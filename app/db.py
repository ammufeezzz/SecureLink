from dotenv import load_dotenv
import os
from urllib.parse import quote_plus
import pymongo
from pymongo import ReturnDocument


load_dotenv()

username = os.getenv("MONGODB_USERNAME")
password = quote_plus(os.getenv("MONGODB_PASSWORD"))
cluster = os.getenv("MONGODB_CLUSTER")




uri = os.getenv("MONGODB_URI") or f"mongodb+srv://{username}:{password}@{cluster}/?retryWrites=true&w=majority&appName=SecureLink"

client=pymongo.MongoClient(uri)

db=client["SecureLink"]


links_collection=db["links"]
blocked_collection=db["blocked_links"]
counters_collection=db["counters"]
users_collection=db["users"]

links_collection.create_index([("owner",1),("url",1)],unique=True)
users_collection.create_index("username",unique=True)


def get_next_id():
    result=counters_collection.find_one_and_update(
        {"_id":"url_counter"},
        {"$inc":{"seq":1}},
        upsert=True,
        return_document=ReturnDocument.AFTER 
    )
    
    return result["seq"]


if __name__=="__main__":
    print(get_next_id())
    print(get_next_id())
    print(get_next_id())
    
       
