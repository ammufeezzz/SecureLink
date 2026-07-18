from urllib.parse import urlparse
import tldextract
import ipaddress
import ssl,socket
import requests
from bs4 import BeautifulSoup 

class URLUtils:
    def __init__(self, url):
        self.url=url
        self.parsed_url=urlparse(url=url)
        self.extracted=tldextract.extract(url)
        
        
    @staticmethod
    def is_ip_address(url):
        try:
            ipaddress.ip_address(url)
            return True
        except ValueError:
            return False    
    
    @staticmethod
    def is_shortened_url(url):
        shortened_domains = {
    "bit.ly",
    "tinyurl.com",
    "t.co",
    "goo.gl",
    "is.gd",
    "ow.ly",
    "buff.ly",
    "rebrand.ly",
}    
        return url in shortened_domains
    
    def verify_tls_handshake(self)->int:
        try:
            hostname=self.parsed_url.hostname
            port = self.parsed_url.port or 443    
            context = ssl.create_default_context()
            with socket.create_connection((hostname,port),timeout=5) as sock:
                with context.wrap_socket(sock, server_hostname=hostname) as ssock:
                    cert=ssock.getpeercert() 
                    
            return 1 if cert else 0         
        except ssl.SSLCertVerificationError:
            return 0
        except Exception:
            return -1
        
    def scrape_page(self):
        try:
            headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/138.0.0.0 Safari/537.36"
            )
                     }  
            
            response=requests.get(self.url,headers=headers,timeout=5)
            return BeautifulSoup(response.content, 'html.parser') if response.status_code==200 else None   
        
        except Exception:
            return None
        
    def is_external(self,link)->bool:
        if not link:
            return False
        
        link_domain=tldextract.extract(link).top_domain_under_public_suffix
        
        if link_domain=="":
            return False
        return link_domain!=self.extracted.top_domain_under_public_suffix
    
    def is_bad_anchor(self,href):
        if not href or href=='#' or href.startswith("javascript"):
            return True
        
        return self.is_external(href)
    
    
    def get_request_url(self,soup)->int:
        if soup is None:
            return -1
        #find all media tags
        all_media_tags=soup.find_all(['img','video','audio','embed','iframe'])
        
        #find source of all the media tags
        
        all_media_sources=[tag.get('src') for tag in all_media_tags if tag.get('src')]
        
        #now check how many of these soruces are external 
        
        external_media_sources=[src for src in all_media_sources if self.is_external(src)]
        
        if len(all_media_sources)==0:
            return 1
        
        percentage=len(external_media_sources)/len(all_media_sources)*100
        
        return 1 if percentage<22 else 0 if percentage<61 else -1 
    
    def get_url_of_anchor(self,soup)->int:
        if soup is None: 
            return -1 
        
        all_anchor_tags=soup.find_all('a')
        all_anchor_sources=[tag.get('href') for tag in all_anchor_tags if tag.get('href')]
        
        external_anchor_sources=[src for src in all_anchor_sources if self.is_bad_anchor(src)]
        
        if len(all_anchor_sources)==0:
            return 1
        
        percentage=len(external_anchor_sources)/len(all_anchor_sources)*100
        
        return 1 if percentage<31 else 0 if percentage<67 else -1
    
    
    def get_links_in_tags(self,soup):
        if soup is None:
            return -1
        
        link_hrefs=[tag.get('href') for tag in soup.find_all('link') if tag.get('href')]
        script_srcs=[tag.get('src') for tag in soup.find_all('script') if tag.get('src') ]
        
        all_sources=link_hrefs+script_srcs
        
        external_sources=[src for src in all_sources if self.is_external(src)]
        
        if len(all_sources)==0:
            return 1
        
        percentage=len(external_sources)/len(all_sources)*100
        
        return 1 if percentage<17 else 0 if percentage<81 else -1 
    
    
    def get_sfh(self,soup):
        if soup is None:
            return -1
        
        form=soup.find('form')
        
        if form is None:
            return 1
        
        action=form.get('action')
        
        if action=="" or action is None or action=="about:blank":
            return -1
        
        if self.is_external(action):
            return 0
        
        return 1 
        
        
         
        
        
        
        
            


        
    def extract_features(self)->dict[str,int]:
        URL_Length=-1 if len(self.url)>75 else 1 if len(self.url)<54 else 0
        
        sub_domain=[i for i in self.extracted.subdomain.split('.') if i]
        
        having_Sub_Domain=-1 if (len(sub_domain)-1 if 'www' in sub_domain else len(sub_domain))>2 else 0 if (len(sub_domain)-1 if 'www' in sub_domain else len(sub_domain))==2 else 1
        
        having_At_Symbol=-1 if '@' in self.url else 1
        
        double_slash_redirecting=-1 if self.url.rfind('//')>7 else 1
        
        Prefix_Suffix=-1 if '-' in self.extracted.domain else 1
        
        HTTPS_token=-1 if 'https' in self.parsed_url.hostname else 1
        
        having_IP_Address=-1 if self.is_ip_address(self.parsed_url.hostname) else 1
        
        Shortining_Service=-1 if self.is_shortened_url(self.extracted.top_domain_under_public_suffix) else 1
        
        soup=self.scrape_page()
        
        
        return {
            'URL_Length': URL_Length,
            'having_Sub_Domain': having_Sub_Domain,
            'having_At_Symbol': having_At_Symbol,
            'double_slash_redirecting': double_slash_redirecting,
            'Prefix_Suffix': Prefix_Suffix,
            'HTTPS_token': HTTPS_token,
            'having_IP_Address': having_IP_Address,
            'Shortining_Service': Shortining_Service,
            'SSLfinal_State':self.verify_tls_handshake(),
            'Request_URL':self.get_request_url(soup),
            'URL_of_Anchor':self.get_url_of_anchor(soup),
            'Links_in_tags':self.get_links_in_tags(soup),
            'SFH':self.get_sfh(soup)
        }
        
   
if __name__ == "__main__":
    print(URLUtils("https://this-domain-definitely-does-not-exist-99999.com"
).extract_features())
