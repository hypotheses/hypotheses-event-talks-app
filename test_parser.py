import xml.etree.ElementTree as ET
import urllib.request
from bs4 import BeautifulSoup
import json

def fetch_and_parse_feed():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    req = urllib.request.Request(
        url, 
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
    )
    with urllib.request.urlopen(req) as response:
        xml_data = response.read()
    
    root = ET.fromstring(xml_data)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    
    for entry in root.findall('atom:entry', ns):
        title = entry.find('atom:title', ns).text  # Date
        updated = entry.find('atom:updated', ns).text
        link_elem = entry.find("atom:link[@rel='alternate']", ns)
        link = link_elem.attrib['href'] if link_elem is not None else "https://cloud.google.com/bigquery/docs/release-notes"
        content_elem = entry.find('atom:content', ns)
        content_html = content_elem.text if content_elem is not None else ""
        
        soup = BeautifulSoup(content_html, 'html.parser')
        h3s = soup.find_all('h3')
        if not h3s:
            update_text = soup.get_text(separator=' ').strip()
            entries.append({
                'date': title,
                'updated': updated,
                'type': 'Announcement',
                'html_content': content_html,
                'text_content': update_text,
                'link': link
            })
        else:
            for h3 in h3s:
                update_type = h3.get_text().strip()
                sibling_html = []
                sibling = h3.next_sibling
                while sibling and sibling.name != 'h3':
                    if sibling.name is not None:
                        sibling_html.append(str(sibling))
                    sibling = sibling.next_sibling
                
                update_html = "".join(sibling_html)
                update_text = BeautifulSoup(update_html, 'html.parser').get_text(separator=' ').strip()
                entries.append({
                    'date': title,
                    'updated': updated,
                    'type': update_type,
                    'html_content': update_html,
                    'text_content': update_text,
                    'link': link
                })
            
    return entries

if __name__ == "__main__":
    try:
        entries = fetch_and_parse_feed()
        print(f"Parsed {len(entries)} updates successfully.")
        if entries:
            print("\nFirst 3 parsed updates:")
            print(json.dumps(entries[:3], indent=2))
    except Exception as e:
        print(f"Error parsing feed: {e}")
