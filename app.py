from flask import Flask, render_template, jsonify
import xml.etree.ElementTree as ET
import urllib.request
from bs4 import BeautifulSoup
import traceback

app = Flask(__name__)

# Cache parsed release notes in memory
cached_notes = None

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
        title = entry.find('atom:title', ns).text  # e.g., "June 15, 2026"
        updated = entry.find('atom:updated', ns).text
        
        # Extract link
        link_elem = entry.find("atom:link[@rel='alternate']", ns)
        link = link_elem.attrib['href'] if link_elem is not None else "https://cloud.google.com/bigquery/docs/release-notes"
        
        # Extract HTML content
        content_elem = entry.find('atom:content', ns)
        content_html = content_elem.text if content_elem is not None else ""
        
        soup = BeautifulSoup(content_html, 'html.parser')
        h3s = soup.find_all('h3')
        
        if not h3s:
            # If no h3s are found, treat the whole content block as a single general update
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
            # Split updates by h3 tag
            for h3 in h3s:
                update_type = h3.get_text().strip()
                sibling_html = []
                sibling = h3.next_sibling
                
                # Collect siblings until next h3
                while sibling and sibling.name != 'h3':
                    if sibling.name is not None:
                        sibling_html.append(str(sibling))
                    sibling = sibling.next_sibling
                
                update_html = "".join(sibling_html)
                update_text = BeautifulSoup(update_html, 'html.parser').get_text(separator=' ').strip()
                
                # Cleanup double spaces/newlines
                update_text = " ".join(update_text.split())
                
                entries.append({
                    'date': title,
                    'updated': updated,
                    'type': update_type,
                    'html_content': update_html,
                    'text_content': update_text,
                    'link': link
                })
                
    return entries

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    global cached_notes
    try:
        # Fetch fresh data
        notes = fetch_and_parse_feed()
        cached_notes = notes
        return jsonify({
            'status': 'success',
            'data': notes
        })
    except Exception as e:
        print(f"Error fetching feed: {e}")
        traceback.print_exc()
        
        # Return cached notes as fallback if they exist
        if cached_notes:
            return jsonify({
                'status': 'fallback',
                'message': 'Failed to fetch fresh release notes, displaying cached version.',
                'data': cached_notes
            })
            
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

if __name__ == '__main__':
    # Run server locally on port 5001
    app.run(debug=True, host='0.0.0.0', port=5001)
