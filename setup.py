from setuptools import find_packages,setup
from typing import List

def get_requirement()->List[str]:
    """
    This function will return list of requirements 
    """

    requirement_list=[]

    try:
        with open('requirements.txt','r') as file:
            #Read lines from the file
            lines=file.readlines()

            for line in lines:
                requirement=line.strip()

                if requirement and requirement!='-e .':
                    requirement_list.append(requirement)
    except FileNotFoundError:
        print("requirements.txt file not found")



    return requirement_list    


setup(
    name='SecureLink',
    version='0.0.0.1',
    author='Ammar Mufeez',
    author_email='mufeezammar29@gmail.com',
    packages=find_packages(),
    install_requires=get_requirement()
)
