import yaml
from networksecurity.exception import NetworkSecurityException
from networksecurity.logging import logging
import os 
import sys
import numpy as np
import pickle 
import dill
from sklearn.metrics import f1_score
from sklearn.model_selection import GridSearchCV

def read_yaml_file(file_path:str)->dict:
    try:
        with open(file_path,"rb") as yaml_file:
            return yaml.safe_load(yaml_file)
    except Exception as e:
        raise NetworkSecurityException(e,sys)
    
def write_yaml_file(file_path:str,content:object,replace:bool=False)->None:
    try:
        if replace:
            if os.path.exists(file_path):
                os.remove(file_path)
        os.makedirs(os.path.dirname(file_path),exist_ok=True)
        with open(file_path,"w") as file:
            yaml.dump(content,file)
    except Exception as e:
        raise NetworkSecurityException(e,sys)            
 
def save_numpy_array_data(file_path:str,array:np.array):
    try:
        dir_path=os.path.dirname(file_path)
        os.makedirs(dir_path,exist_ok=True)
        with open(file_path,"wb") as file_obj:
            np.save(file_obj,array)
    except Exception as e:
        raise NetworkSecurityException(e,sys)
    
def save_object(file_path:str,obj:object)->None:
    try:
        logging.info("Entered the save object method of MainUtils class")
        os.makedirs(os.path.dirname(file_path),exist_ok=True)
        with open(file_path,"wb") as file_obj:
            pickle.dump(obj,file_obj)
        logging.info("Exiting the save object method of MainUtils class")

    except Exception as e:
        raise NetworkSecurityException(e,sys)
    
def load_object(file_path:str)->object:
    try:
        logging.info("Entered the load object method of MainUtils class")
        if not os.path.exists(file_path):
            raise Exception(f"The file:{file_path} does not exist")
       
        with open(file_path,"rb") as file_obj:
            print(file_obj) 
            return pickle.load(file_obj)
    except Exception as e:
        raise NetworkSecurityException(e,sys)    
    
def load_numpy_array_data(file_path:str)->np.array:
    try:
        with open(file_path,"rb") as file_obj:
            return np.load(file_obj)
    except Exception as e:
        raise NetworkSecurityException(e,sys) 
    
def evaluate_model(X_train,y_train,X_test,y_test,models,param):
    try:
        report={}
        for i in range(len(models)):
            model=list(models.values())[i]
            params=param[list(models.keys())[i]]
            
            gs=GridSearchCV(model,params,cv=3)
            gs.fit(X_train,y_train)
            
            model.set_params(**gs.best_params_)
            model.fit(X_train,y_train)
            
            y_train_pred=gs.predict(X_train)
            y_test_pred=gs.predict(X_test)
            
            train_model_score=f1_score(y_train,y_train_pred,zero_division=0)
            test_model_score=f1_score(y_test,y_test_pred,zero_division=0)
            
            report[list(models.keys())[i]]=test_model_score
            
        return report    
            
    except Exception as e:
        raise NetworkSecurityException(e,sys)    
        
    
    
           
        
            
    
    
                
        
            
        
        