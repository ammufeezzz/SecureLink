from networksecurity.components.data_ingestion import DataIngestion
from networksecurity.components.data_validation import DataValidation
from networksecurity.components.data_transformation import DataTransformation
from networksecurity.exception import NetworkSecurityException
from networksecurity.logging import logging
from networksecurity.entity import DataIngestionConfig,DataValidationConfig,DataTransformationConfig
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
        
        datatransformationconfig=DataTransformationConfig(trainingpipelineconfig)
        data_transformation=DataTransformation(datavalidationartifact,datatransformationconfig)
        
        logging.info("Initiate Data Transformation")
        
        datatransformationartifact=data_transformation.initiate_data_transformation()
        print(datatransformationartifact)
        
        logging.info("Data Transformation Completed")
        
        
        
    except Exception as e:
        raise NetworkSecurityException(e,sys)    
        
        
        
        
    