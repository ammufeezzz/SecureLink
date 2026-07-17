from networksecurity.exception import NetworkSecurityException
from networksecurity.logging import logging
from networksecurity.entity import DataIngestionConfig
from networksecurity.entity import DataIngestionArtifact
import sys
import os
import numpy as np
from sklearn.model_selection import train_test_split
import pymongo
from typing import List
from dotenv import load_dotenv
from urllib.parse import quote_plus
import pandas as pd


load_dotenv()

username = os.getenv("MONGODB_USERNAME")
password = quote_plus(os.getenv("MONGODB_PASSWORD"))
cluster = os.getenv("MONGODB_CLUSTER")



uri =  f"mongodb+srv://{username}:{password}@{cluster}/?retryWrites=true&w=majority&appName=SecureLink"


class DataIngestion:
    def __init__(self,data_ingestion_config:DataIngestionConfig):
        try:
            self.data_ingestion_config=data_ingestion_config
        except Exception as e:
            raise NetworkSecurityException(e,sys)
        
    
    def export_collection_as_dataframe(self):
        try:
            database_name=self.data_ingestion_config.database_name
            collection_name=self.data_ingestion_config.collection_name
            
            client=pymongo.MongoClient(uri)
            
            db = client[database_name]
            coll = db[collection_name]
            
            df=pd.DataFrame(list(coll.find()))
            
            if "_id" in df.columns.to_list():
                df=df.drop(columns='_id')
                
            #keep only the columns which are present in the schema file
            df=df[["having_IP_Address","URL_Length","Shortining_Service","having_At_Symbol","double_slash_redirecting","Prefix_Suffix","having_Sub_Domain","HTTPS_token","SSLfinal_State","URL_of_Anchor","Request_URL","Links_in_tags","SFH","Result"]]    
            
            
            df.replace({"na":np.nan},inplace=True)   
            
            return df 
                
            
          
        except Exception as e:
            raise NetworkSecurityException(e,sys)
                 
    def export_data_into_feature_store(self,dataframe:pd.DataFrame):
        feature_store_file_path=self.data_ingestion_config.feature_store_file_path   
        
        ###creating folder
        dir_path=os.path.dirname(feature_store_file_path)
        os.makedirs(dir_path,exist_ok=True)
        
        dataframe.to_csv(feature_store_file_path,index=False,header=True)
        
        return dataframe 
    
    def split_data_as_train_test(self,dataframe:pd.DataFrame):
        try:
            train_set,test_set=train_test_split(
                dataframe,test_size=self.data_ingestion_config.train_test_split_ration
            )
            logging.info(
                "Performed train test split on Dataframe"
            )
            
            logging.info(
                "Exited split_data_as_train_test method of DataIngestion Class  "
            )
            
            dir_path=os.path.dirname(self.data_ingestion_config.training_file_path)
            
            os.makedirs(dir_path,exist_ok=True)
            
            logging.info("Exporting train and test file path   ")
            
            train_set.to_csv(
                self.data_ingestion_config.training_file_path,index=False,header=True
            )
            
            test_set.to_csv(
                self.data_ingestion_config.testing_file_path,index=False,header=True
            )
            
            logging.info("Exported train and test file path")
            
        except Exception as e:
            raise NetworkSecurityException(e,sys)
                
        
    def initiate_data_ingestion(self):
        try:
            dataframe=self.export_collection_as_dataframe()
            dataframe=self.export_data_into_feature_store(dataframe)
            self.split_data_as_train_test(dataframe)
            dataingestionartifact=DataIngestionArtifact(trained_file_path=self.data_ingestion_config.training_file_path,test_file_path=self.data_ingestion_config.testing_file_path)  
            
            return dataingestionartifact          
            
        except Exception as e:
            raise NetworkSecurityException(e,sys)
            
    


 


