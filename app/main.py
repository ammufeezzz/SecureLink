from fastapi import FastAPI,HTTPException,Depends,BackgroundTasks,Request
from networksecurity.utils.main_utils import load_object
from pydantic import BaseModel
from networksecurity.utils.ml_utils.model import URLUtils
import pandas as pd 
import json
import re
from app import base62encode,get_next_id,get_reasons,links_collection,blocked_collection,hash_password,verify_password,users_collection,redis_client
from datetime import datetime,timezone,timedelta
from typing import Literal
from fastapi.responses import RedirectResponse
from pymongo.errors import DuplicateKeyError
import jwt
import os 
from dotenv import load_dotenv
from fastapi.security import OAuth2PasswordBearer,OAuth2PasswordRequestForm
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, field_validator
from urllib.parse import urlparse


load_dotenv() 

JWT_SECRET=os.getenv("JWT_SECRET")
BASE_URL = os.getenv("BASE_URL", "http://localhost:8000")
JWT_ALGORITHM="HS256"

oauth2_scheme=OAuth2PasswordBearer(tokenUrl="/auth/login")

network_model=load_object("final_models/model.pkl") 

app=FastAPI(title="SecureLink")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

def analyze_url(url:str):
    features=URLUtils(url).extract_features()
    df=pd.DataFrame([features])[network_model.preprocessor.feature_names_in_]
    prediction=network_model.predict(df)[0]
    return prediction,features


def get_current_user(token:str=Depends(oauth2_scheme)):
    try:
        payload=jwt.decode(token,JWT_SECRET,algorithms=[JWT_ALGORITHM])
        return payload["sub"]
    
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401,detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401,detail="Invalid Token")
    
def record_clicks(code:str):
    today=datetime.now(timezone.utc).strftime("%Y-%m-%d")  
    links_collection.update_one(
        {"_id":code},
        {
            "$inc":{"total_clicks":1,f"daily_clicks.{today}":1},
            "$set":{"last_accessed":datetime.now(timezone.utc)} 
        }
    )  

def rate_limit(current_user:str=Depends(get_current_user)):
    key=f"current_user:{current_user}"
    count=redis_client.incr(key)
    if count==1:
        redis_client.expire(key,60)
    
    if count>10:
        raise HTTPException(status_code=429,detail="Too many requests, slow down!")  
    
    return current_user  

def rate_limit_ip(request:Request):
    ip=request.client.host
    key=f"ratelimit:ip:{ip}"
    count=redis_client.incr(key)
    if count==1:
        redis_client.expire(key,60)
    if count>20:
        raise HTTPException(status_code=429,detail="Too many requests, slow down!")  
    
def rate_limit_login(request:Request):
    ip=request.client.host
    key=f"ratelimit:login:{ip}"
    count=redis_client.incr(key)
    if count==1:
        redis_client.expire(key,60)
    if count>5:
        raise HTTPException(status_code=429,detail="Too many requests, slow down!")  
          

class URLRequest(BaseModel):
    url:str
    
    @field_validator("url")
    @classmethod
    def normalize_url(cls,v):
        v=v.strip()
        
        if not v:
            raise ValueError("URL cannot be empty")
        
        if not urlparse(v).scheme:
            v="https://"+v
            
            
        return v    


class ShortenRequest(URLRequest):
    expires_in_days: Literal[1, 7, 30] | None = None
    alias: str | None = None

    @field_validator("alias")
    @classmethod
    def normalize_alias(cls, value):
        if value is None:
            return value

        value=value.strip().lower()
        if (
            not 3 <= len(value) <= 30
            or re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*",value) is None
        ):
            raise ValueError(
                "Alias must be 3-30 characters with lowercase letters, numbers, and single hyphens"
            )
        return value
         
    
class RegisterRequest(BaseModel):
    username:str
    password:str  


class LinkStatusRequest(BaseModel):
    is_active: bool
    

@app.get("/")
def health():
    return {"status":"SecureLink is running","model_loaded":"network_model is not None"} 

@app.post("/predict")
def predict(request:URLRequest,_:None=Depends(rate_limit_ip)):
    #1. extract the 13 features
    prediction=analyze_url(request.url)[0]
    
    return {"url":request.url,"safe":bool(prediction==1)}

@app.post("/encode")
def encode(request:ShortenRequest,current_user:str=Depends(rate_limit)):
    
       
    prediction,features=analyze_url(request.url)
    
    if prediction!=1:
        reasons=get_reasons(features=features)
        blocked_collection.insert_one({
            "url":request.url,
            "reasons":reasons,
            "timestamp":datetime.now(timezone.utc)
        })
        
        return {
            "safe":False,
            "message":"This URL was blocked as potentially unsafe",
            "reasons":reasons
        }
    expires_at = (
        datetime.now(timezone.utc) + timedelta(days=request.expires_in_days)
        if request.expires_in_days is not None
        else None
    )
    existing=links_collection.find_one({"url":request.url,"owner":current_user})
    if existing:
        if request.alias is not None and existing["_id"]!=request.alias:
            raise HTTPException(
                status_code=409,
                detail="This URL already has a short link. Delete it before assigning another alias."
            )
        code=existing["_id"]
        links_collection.update_one(
            {"_id":code,"owner":current_user},
            {"$set":{"expires_at":expires_at}}
        )
        redis_client.delete(code)
    else:
        link={
            "url":request.url,
            "owner":current_user,
            "is_active":True,
            "expires_at":expires_at,
            "created_at":datetime.now(timezone.utc)
        }
        if request.alias is not None:
            code=request.alias
            try:
                links_collection.insert_one({**link,"_id":code})
            except DuplicateKeyError:
                existing_url=links_collection.find_one(
                    {"url":request.url,"owner":current_user}
                )
                if existing_url is None or existing_url["_id"]!=code:
                    raise HTTPException(
                        status_code=409,
                        detail="That custom alias is already in use."
                    )
                links_collection.update_one(
                    {"_id":code,"owner":current_user},
                    {"$set":{"expires_at":expires_at}}
                )
        else:
            while True:
                code=base62encode(get_next_id())
                try:
                    links_collection.insert_one({**link,"_id":code})
                    break
                except DuplicateKeyError:
                    existing_url=links_collection.find_one(
                        {"url":request.url,"owner":current_user}
                    )
                    if existing_url is not None:
                        code=existing_url["_id"]
                        links_collection.update_one(
                            {"_id":code,"owner":current_user},
                            {"$set":{"expires_at":expires_at}}
                        )
                        break
                    if links_collection.find_one({"_id":code}) is None:
                        raise
                    continue
        
    return {
            "safe":True,
            "short_url":f"{BASE_URL}/r/{code}",
            "code":code,
            "expires_at":expires_at
        }       

@app.post("/auth/register")
def register(request:RegisterRequest,_:None=Depends(rate_limit_ip)):
    hashed=hash_password(request.password)
    try:
        users_collection.insert_one({
            "username":request.username,
            "password":hashed,
            "created_at":datetime.now(timezone.utc)
        })
    except DuplicateKeyError:
        raise HTTPException(status_code=400,detail="Username already taken")
    return {"message":"User registered successfully!"} 

@app.post("/auth/login")
def login(form_data:OAuth2PasswordRequestForm=Depends(),_:None=Depends(rate_limit_login)):
    #check is user exists in the db
    user=users_collection.find_one({"username":form_data.username})
    
    if user is None or not verify_password(form_data.password,user["password"]):
        raise HTTPException(status_code=401,detail="Invalid username or password")
    
    payload={
        "sub":form_data.username,
        "exp":datetime.now(timezone.utc)+timedelta(hours=1)
    }
    
    token=jwt.encode(payload,JWT_SECRET,JWT_ALGORITHM)
    return {
        "user_name":form_data.username,
        "access_token":token,
        "token_type":"bearer"
    }
    
# @app.get("/analytics/{code}")
# def analytics(code:str):
#     doc=links_collection.find_one({"_id":code})
#     if doc is None:
#         raise HTTPException(status_code=404,detail="Short link not found")
    
#     return {
#         "code":code,
#         "total_clicks":doc.get("total_clicks",0),
#         "daily_clicks":doc.get("daily_clicks",{}),
#         "last_accessed":doc.get("last_accessed")
#     }    
    
@app.get("/my-links")
def my_links(current_user:str=Depends(get_current_user)):
    links=links_collection.find({"owner":current_user})
    return[
        {
            "code":link["_id"],
            "url":link["url"],
            "short_url":f"{BASE_URL}/r/{link['_id']}",
            "total_clicks":link.get("total_clicks",0),
            "daily_clicks":link.get("daily_clicks",{}),
            "last_accessed":link.get("last_accessed"),
            "is_active":link.get("is_active",True),
            "expires_at":link.get("expires_at")
            
        }
        for link in links
    ]    

@app.patch("/my-links/{code}/status")
def update_link_status(
    code:str,
    request:LinkStatusRequest,
    current_user:str=Depends(get_current_user)
):
    result=links_collection.update_one(
        {"_id":code,"owner":current_user},
        {"$set":{"is_active":request.is_active}}
    )
    if result.matched_count==0:
        raise HTTPException(status_code=404,detail="Short link not found")

    redis_client.delete(code)
    return {"code":code,"is_active":request.is_active}

@app.delete("/my-links/{code}")
def delete_link(code:str,current_user:str=Depends(get_current_user)):
    result=links_collection.delete_one({"_id":code,"owner":current_user})
    if result.deleted_count==0:
        raise HTTPException(status_code=404,detail="Short link not found")

    redis_client.delete(code)
    return {"message":"Short link deleted"}
        
@app.get("/r/{code}")
def redirect(code:str,background_tasks:BackgroundTasks):
    cached=redis_client.get(code)
    link_data=None
    if cached is not None:
        try:
            candidate=json.loads(cached)
        except json.JSONDecodeError:
            candidate=None
        if isinstance(candidate,dict) and isinstance(candidate.get("url"),str):
            link_data=candidate

    if link_data is None:
        doc=links_collection.find_one({"_id":code})
        if doc is None:
            raise HTTPException(status_code=404,detail="Short Link not found")
        expires_at=doc.get("expires_at")
        if isinstance(expires_at,datetime):
            if expires_at.tzinfo is None:
                expires_at=expires_at.replace(tzinfo=timezone.utc)
            expires_at=expires_at.isoformat()
        link_data={
            "url":doc["url"],
            "is_active":doc.get("is_active",True),
            "expires_at":expires_at
        }
        redis_client.set(code,json.dumps(link_data),ex=86400)

    if not link_data.get("is_active",True):
        raise HTTPException(status_code=410,detail="This short link is paused")

    expires_at=link_data.get("expires_at")
    if expires_at is not None:
        expires_at=datetime.fromisoformat(expires_at)
        if expires_at.tzinfo is None:
            expires_at=expires_at.replace(tzinfo=timezone.utc)
        if expires_at<=datetime.now(timezone.utc):
            raise HTTPException(status_code=410,detail="This short link has expired")

    url=link_data["url"]
    
    background_tasks.add_task(record_clicks,code)
            
    return RedirectResponse(url=url,status_code=302)    
