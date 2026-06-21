from networksecurity.components.data_ingestion import DataIngestion
from networksecurity.exception import NetworkSecurityException
from networksecurity.logging import logging
from networksecurity.entity import DataIngestionConfig
from networksecurity.entity import TrainingPipelineConfig
import sys

if __name__=='__main__':
    try:
        trainingpipelineconfig=TrainingPipelineConfig()
        dataingestionconfig=DataIngestionConfig(trainingpipelineconfig)
        dataingestion=DataIngestion(dataingestionconfig)
        
        logging.info("Initiate the data ingestion")
        
        dataingestionartifact=dataingestion.initiate_data_ingestion()
        
        print(dataingestionartifact)
        
    except Exception as e:
        raise NetworkSecurityException(e,sys)    
        
        
        
        
    