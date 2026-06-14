import os 
import sys
import json
from dotenv import load_dotenv
from urllib.parse import quote_plus
import certifi
import pandas as pd
import numpy as np
import pymongo
from networksecurity.exception import NetworkSecurityException
from networksecurity.logging import logging


load_dotenv()

username = os.getenv("MONGODB_USERNAME")
password = quote_plus(os.getenv("MONGODB_PASSWORD"))
cluster = os.getenv("MONGODB_CLUSTER")



uri =  f"mongodb+srv://{username}:{password}@{cluster}/?retryWrites=true&w=majority&appName=SecureLink"

ca=certifi.where()

class NetworkDataExtract():
    def __init__(self):
        try:
            pass
        except Exception as e:
            raise NetworkSecurityException(e,sys)
        
    def cv_to_json_converter(self,file_path):
        try:
            df=pd.read_csv(file_path)
            df.reset_index(drop=True,inplace=True)
            data=df.to_dict(orient="records")
            return data
        except Exception as e:
            raise NetworkSecurityException(e,sys)   
        
    def insert_data_mongodb(self,records,database,collection):
        try:
            client=pymongo.MongoClient(uri)
            db = client[database]
            coll = db[collection]

            coll.insert_many(records)

            return len(records)
        except Exception as e:
            raise NetworkSecurityException(e,sys)
            
if __name__=='__main__':
    FILE_PATH = "Network_Data/phisingData.csv"
    DATABASE="SecureLink"
    Collection="NetworkData"
    networkobj=NetworkDataExtract()
    records=networkobj.cv_to_json_converter(FILE_PATH)
    
    no_of_records=networkobj.insert_data_mongodb(records,DATABASE,Collection)
    
    print(no_of_records) 
