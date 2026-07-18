from typing import List
import bcrypt


def base62encode(num):
    
    if num==0:
        return "0"
    charset="0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
    code=""
    
    while num:
        code=code+charset[num%62]
        num//=62
        
    return code 

REASONS = {
    "having_IP_Address":        "uses a raw IP address instead of a domain name",
    "having_At_Symbol":         "contains an '@' symbol to disguise the real destination",
    "URL_Length":               "is suspiciously long",
    "Shortining_Service":       "uses a URL shortening service",
    "double_slash_redirecting": "contains a suspicious '//' redirect",
    "Prefix_Suffix":            "has a dash in the domain name",
    "having_Sub_Domain":        "has too many subdomains",
    "HTTPS_token":              "hides 'https' inside the domain name",
    "SSLfinal_State":           "has no valid HTTPS certificate",
    "Request_URL":              "loads most of its media from external sites",
    "URL_of_Anchor":            "has mostly external or broken links",
    "Links_in_tags":            "loads scripts/styles from external sites",
    "SFH":                      "submits its form to a suspicious location",
}

def get_reasons(features:dict)->List[str]:
    res=[]
    for feature,value in features.items():
        if value==-1:
            res.append(REASONS[feature])
    return res   

def hash_password(password:str)->str:
    hashed=bcrypt.hashpw(password.encode(),bcrypt.gensalt()).decode()
    
    return hashed

def verify_password(password:str,hashed:str):
    return bcrypt.checkpw(password.encode(),hashed.encode())  
     
        
    
    

        
    