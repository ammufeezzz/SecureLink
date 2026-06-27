from networksecurity.components.data_ingestion import DataIngestion
from networksecurity.components.data_validation import DataValidation
from networksecurity.exception import NetworkSecurityException
from networksecurity.logging import logging
from networksecurity.entity import DataIngestionConfig,DataValidationConfig
from networksecurity.entity import TrainingPipelineConfig
import sys

if __name__=='__main__':
    try:
        trainingpipelineconfig=TrainingPipelineConfig()
        dataingestionconfig=DataIngestionConfig(trainingpipelineconfig)
        dataingestion=DataIngestion(dataingestionconfig)
        
        logging.info("Initiate the data ingestion")
        
        dataingestionartifact=dataingestion.initiate_data_ingestion()
        
        logging.info("Data Ingestion completed")
        
        print(dataingestionartifact)

        
        datavalidationconfig=DataValidationConfig(trainingpipelineconfig)
        
        data_validation=DataValidation(dataingestionartifact,datavalidationconfig)
        
        logging.info("Initiate Data validation")
        
        datavalidationartifact=data_validation.initiate_data_validation()
        
        logging.info("Data Validation Completed")
        
        print(datavalidationartifact)
        
        
        
    except Exception as e:
        raise NetworkSecurityException(e,sys)    
        
        
        
        
    