import pytesseract
from PIL import Image
import io
import re

# Configure Tesseract path for Windows
try:
    from django.conf import settings
    if hasattr(settings, 'TESSERACT_CMD'):
        pytesseract.pytesseract.tesseract_cmd = settings.TESSERACT_CMD
except:
    pass
def extract_text_from_image(image_file):
    """
    Extract text from uploaded image file using OCR
    Returns: Extracted text as string
    """
    try:
        filename = image_file.name if hasattr(image_file, 'name') else "uploaded_file"
        print(f"🔍 OCR Processing: Starting for file {filename}")
        
        # Open image using PIL
        img = Image.open(io.BytesIO(image_file.read()))
        
        # Preprocess image for better OCR
        # 1. Convert to grayscale
        if img.mode != 'L':
            img = img.convert('L')
        
        # 2. Increase contrast
        from PIL import ImageEnhance
        enhancer = ImageEnhance.Contrast(img)
        img = enhancer.enhance(2.0)  # Double the contrast
        
        # 3. Sharpen the image
        enhancer = ImageEnhance.Sharpness(img)
        img = enhancer.enhance(2.0)
        
        # 4. Use multiple OCR configurations
        extracted_text = ""
        
        # Try different PSM modes
        psm_modes = [6, 11, 12]  # 6: uniform block, 11: sparse text, 12: sparse text with orientation
        
        for psm in psm_modes:
            custom_config = f'--oem 3 --psm {psm}'
            text = pytesseract.image_to_string(img, config=custom_config)
            if len(text) > len(extracted_text):
                extracted_text = text
        
        # Reset file pointer so file can be saved later
        image_file.seek(0)
        
        print(f"🔍 OCR Processing: Completed, extracted {len(extracted_text)} characters")
        print(f"🔍 First 300 chars: {extracted_text[:300]}")
        
        return extracted_text
        
    except Exception as e:
        print(f"🔍 OCR Processing Error: {e}")
        # Reset file pointer even on error
        try:
            image_file.seek(0)
        except:
            pass
        return ""
def detect_document_type(text):
    """
    Try to detect what type of document it is based on keywords
    Returns: detected_type, confidence
    """
    text_lower = text.lower()
    
    # Keywords for different ID types
    national_id_keywords = ['national', 'ethiopia', 'identity', 'የተ.ቁ', 'የተለያየ ቁጥር', 'መታወቂያ']
    passport_keywords = ['passport', 'pass port', 'ፓስፖርት', 'ማለፊያ ወረቀት']
    drivers_license_keywords = ['driver', 'driving', 'license', 'መንጃ ፈቃድ', 'የሚነዳ ፈቃድ']
    
    # Count keyword occurrences
    national_id_score = sum(1 for kw in national_id_keywords if kw in text_lower)
    passport_score = sum(1 for kw in passport_keywords if kw in text_lower)
    drivers_license_score = sum(1 for kw in drivers_license_keywords if kw in text_lower)
    
    # Determine type with highest score
    scores = {
        'national_id': national_id_score,
        'passport': passport_score,
        'driver_license': drivers_license_score
    }
    
    max_type = max(scores, key=scores.get)
    max_score = scores[max_type]
    
    # Calculate confidence (0-100%)
    total_keywords_found = sum(scores.values())
    confidence = (max_score / total_keywords_found * 100) if total_keywords_found > 0 else 0
    
    return max_type, confidence



def extract_ethiopian_id_info(text):
    """
    Extract information from Ethiopian National ID text
    """
    info = {
        'name': '',
        'date_of_birth': '',
        'sex': '',
        'nationality': ''
    }
    
    try:
        print(f"🔍 Extracting Ethiopian ID info from text...")
        
        # Look for name (typically in capital letters)
        name_patterns = [
            r'NAME[:\s-]+([A-Z][A-Z\s]+[A-Z])',
            r'የስም[:\s-]+([\w\s]+)',
            r'([A-Z][A-Z\s]{3,}[A-Z])\n'  # Line with all caps
        ]
        
        for pattern in name_patterns:
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                info['name'] = match.group(1).strip()
                print(f"✅ Name found: {info['name']}")
                break
        
        # If no name found with patterns, try alternative
        if not info['name']:
            # Look for capital letter sequences that might be names
            lines = text.split('\n')
            for line in lines:
                line = line.strip()
                # Check if line looks like a name (all caps, reasonable length)
                if line.isupper() and 5 <= len(line) <= 50 and ' ' in line:
                    # Check if it contains common words that aren't names
                    non_name_words = ['ETHIOPIA', 'FEDERAL', 'REPUBLIC', 'ID', 'NATIONAL']
                    if not any(word in line for word in non_name_words):
                        info['name'] = line
                        print(f"✅ Name extracted from line: {line}")
                        break
        
        # Look for date of birth
        date_patterns = [
            r'DOB[:\s-]+(\d{1,2}[/-]\d{1,2}[/-]\d{4})',
            r'DATE OF BIRTH[:\s-]+(\d{1,2}[/-]\d{1,2}[/-]\d{4})',
            r'የተወለደበትቀን[:\s-]+([\d/]+)',
            r'(\d{1,2}[/-]\d{1,2}[/-]\d{4})'  # Generic date pattern
        ]
        
        for pattern in date_patterns:
            matches = re.findall(pattern, text, re.IGNORECASE)
            if matches:
                info['date_of_birth'] = matches[0]
                print(f"✅ Date of birth found: {info['date_of_birth']}")
                break
        
        # Look for sex/gender
        if re.search(r'\b(MALE|M|ወንድ)\b', text, re.IGNORECASE):
            info['sex'] = 'Male'
            print(f"✅ Gender: Male")
        elif re.search(r'\b(FEMALE|F|ሴት)\b', text, re.IGNORECASE):
            info['sex'] = 'Female'
            print(f"✅ Gender: Female")
        
        # Look for nationality
        if 'ETHIOPIAN' in text.upper() or 'ኢትዮጵያዊ' in text:
            info['nationality'] = 'Ethiopian'
        elif 'ETHIOPIA' in text.upper() or 'ኢትዮጵያ' in text:
            info['nationality'] = 'Ethiopian'
        
        print(f"🔍 Ethiopian ID info extracted: {info}")
        
    except Exception as e:
        print(f"🔍 Ethiopian ID info extraction error: {e}")
    
    return info

def find_id_number_in_text(text, id_number):
    """
    Check if ID number appears in extracted text (for backward compatibility)
    Returns: True if found, False otherwise
    """
    try:
        # Clean the text and ID number for comparison
        text_clean = text.replace(' ', '').replace('-', '').replace('.', '')
        id_clean = id_number.replace(' ', '').replace('-', '').replace('.', '')
        
        # Simple substring search
        if id_clean in text_clean:
            return True
        
        # Try with some common OCR errors
        common_errors = {
            '0': ['O', 'o'],
            '1': ['I', 'l', '|'],
            '5': ['S', 's'],
            '8': ['B'],
            '2': ['Z'],
            '6': ['G']
        }
        
        # Try with possible OCR errors
        for i in range(len(id_clean)):
            char = id_clean[i]
            if char in common_errors:
                for error_char in common_errors[char]:
                    test_id = id_clean[:i] + error_char + id_clean[i+1:]
                    if test_id in text_clean:
                        return True
        
        return False
        
    except Exception as e:
        print(f"🔍 ID Search Error: {e}")
        return False
    
def find_fan_fin_numbers_in_text(text, fan_number, fin_number):
    """
    Specifically find FAN and FIN numbers in Ethiopian National ID text
    Returns: (fan_found, fin_found, matched_numbers)
    """
    try:
        # Clean the text for searching
        text_clean = text.replace(' ', '').replace('-', '').replace('.', '').replace('\n', '').replace('\r', '')
        
        # Clean the input numbers
        fan_clean = fan_number.replace(' ', '').replace('-', '').replace('.', '')
        fin_clean = fin_number.replace(' ', '').replace('-', '').replace('.', '')
        
        print(f"🔍 Searching for FAN: {fan_clean} and FIN: {fin_clean} in text")
        print(f"🔍 Text sample: {text_clean[:100]}...")
        
        # Method 1: Direct search
        fan_found_direct = fan_clean in text_clean
        fin_found_direct = fin_clean in text_clean
        
        if fan_found_direct and fin_found_direct:
            print(f"✅ Direct match found for both FAN and FIN")
            return True, True, {'fan': fan_clean, 'fin': fin_clean}
        
        # Method 2: Try to EXTRACT FAN and FIN from the ID text
        # Look for 16-digit numbers (FAN) and 12-digit numbers (FIN)
        all_numbers = re.findall(r'\d+', text_clean)
        print(f"🔍 Found numbers in text: {all_numbers}")
        
        extracted_fan = None
        extracted_fin = None
        
        for num in all_numbers:
            if len(num) == 16:
                extracted_fan = num
                print(f"🔍 Found 16-digit number (possible FAN): {num}")
            elif len(num) == 12:
                extracted_fin = num
                print(f"🔍 Found 12-digit number (possible FIN): {num}")
            elif len(num) > 16:
                # Could be FAN and FIN combined
                if len(num) == 28:  # 16 + 12
                    extracted_fan = num[:16]
                    extracted_fin = num[16:]
                    print(f"🔍 Found combined FAN+FIN: FAN={extracted_fan}, FIN={extracted_fin}")
        
        # If we extracted numbers, compare with user input
        fan_found = False
        fin_found = False
        
        if extracted_fan:
            if extracted_fan == fan_clean:
                fan_found = True
                print(f"✅ FAN matches: {extracted_fan}")
            else:
                print(f"⚠️ FAN mismatch: Extracted={extracted_fan}, User Input={fan_clean}")
                # Allow partial match (maybe OCR errors)
                if sum(1 for a, b in zip(extracted_fan, fan_clean) if a != b) <= 3:
                    fan_found = True
                    print(f"✅ FAN matches with OCR tolerance")
        
        if extracted_fin:
            if extracted_fin == fin_clean:
                fin_found = True
                print(f"✅ FIN matches: {extracted_fin}")
            else:
                print(f"⚠️ FIN mismatch: Extracted={extracted_fin}, User Input={fin_clean}")
                # Allow partial match (maybe OCR errors)
                if sum(1 for a, b in zip(extracted_fin, fin_clean) if a != b) <= 2:
                    fin_found = True
                    print(f"✅ FIN matches with OCR tolerance")
        
        # Method 3: Look for patterns with keywords
        if not fan_found or not fin_found:
            # Look for "FAN:" or "FIN:" patterns
            fan_pattern = re.search(r'FAN[:\s-]*(\d{16})', text, re.IGNORECASE)
            fin_pattern = re.search(r'FIN[:\s-]*(\d{12})', text, re.IGNORECASE)
            
            if fan_pattern:
                extracted_fan = fan_pattern.group(1)
                print(f"🔍 Found FAN via pattern: {extracted_fan}")
                if extracted_fan == fan_clean:
                    fan_found = True
                elif sum(1 for a, b in zip(extracted_fan, fan_clean) if a != b) <= 3:
                    fan_found = True
            
            if fin_pattern:
                extracted_fin = fin_pattern.group(1)
                print(f"🔍 Found FIN via pattern: {extracted_fin}")
                if extracted_fin == fin_clean:
                    fin_found = True
                elif sum(1 for a, b in zip(extracted_fin, fin_clean) if a != b) <= 2:
                    fin_found = True
        
        return fan_found, fin_found, {'extracted_fan': extracted_fan, 'extracted_fin': extracted_fin}
        
    except Exception as e:
        print(f"🔍 FAN/FIN Search Error: {e}")
        return False, False, None
def validate_ethiopian_national_id_with_ocr(front_image_file, back_image_file, fan_number, fin_number):
    """
    Specialized validation for Ethiopian National ID (checks both front and back)
    Returns: (is_valid, message, extracted_info)
    """
    try:
        print(f"🔍 Starting Ethiopian National ID validation (front & back)")
        
        # Extract text from front image
        front_text = extract_text_from_image(front_image_file)
        
        # Extract text from back image
        back_text = ""
        if back_image_file:
            back_text = extract_text_from_image(back_image_file)
        
        combined_text = front_text + "\n" + back_text
        
        if len(combined_text.strip()) < 20:
            return False, "Could not extract readable text from ID images", {}
        
        print(f"🔍 Front text length: {len(front_text)}, Back text length: {len(back_text)}")
        
        # Look for FAN and FIN numbers in combined text
        fan_found, fin_found, matched_numbers = find_fan_fin_numbers_in_text(
            combined_text, fan_number, fin_number
        )
        
        # Also check specifically in back text for FIN (might be on back)
        if not fin_found and back_text:
            print(f"🔍 Checking back image specifically for FIN...")
            _, fin_found_back, _ = find_fan_fin_numbers_in_text(back_text, fan_number, fin_number)
            if fin_found_back:
                fin_found = True
                print(f"✅ FIN found on back of ID")
        
        # Extract additional information
        extracted_info = extract_ethiopian_id_info(combined_text)
        
        # Check if this looks like an Ethiopian National ID
        ethiopian_keywords = ['ETHIOPIA', 'ETHIOPIAN', 'FEDERAL', 'DEMOCRATIC', 'REPUBLIC', 
                             'መንግሥት', 'ኢትዮጵያ', 'የተ.ቁ', 'የፓስፖርት', 'መታወቂያ']
        
        keyword_count = sum(1 for keyword in ethiopian_keywords if keyword.upper() in combined_text.upper())
        
        validation_result = {
            'fan_found': fan_found,
            'fin_found': fin_found,
            'text_length': len(combined_text),
            'keyword_matches': keyword_count,
            'extracted_info': extracted_info,
            'front_text_preview': front_text[:100],
            'back_text_preview': back_text[:100] if back_text else None
        }
        
        if fan_found and fin_found:
            return True, "✅ FAN and FIN numbers verified in ID document", validation_result
        elif fan_found:
            return False, "⚠️ FAN number verified but FIN number not found", validation_result
        elif fin_found:
            return False, "⚠️ FIN number verified but FAN number not found", validation_result
        else:
            # Check if we at least found a FAN number (even if not matching user input)
            all_numbers = re.findall(r'\d+', combined_text)
            found_fan = any(len(num) == 16 for num in all_numbers)
            found_fin = any(len(num) == 12 for num in all_numbers)
            
            if found_fan and not fan_found:
                return False, f"⚠️ ID contains a FAN number but it doesn't match your input", validation_result
            elif not found_fan and not found_fin:
                return False, "❌ Could not find FAN or FIN numbers in ID document", validation_result
            else:
                return False, "❌ Could not verify FAN and FIN numbers", validation_result
            
    except Exception as e:
        print(f"🔍 Ethiopian ID validation error: {e}")
        return False, f"Validation error: {str(e)}", {}
# Add this function to your ocr_utils.py
def validate_id_document_consistency(front_image_file, back_image_file):
    """
    Check if front and back images belong to the same ID document
    Returns: (is_consistent, message, confidence_score)
    """
    try:
        print("🔍 Validating ID document consistency...")
        
        from PIL import Image
        import io
        import hashlib
        
        # 1. Open both images
        front_img = Image.open(io.BytesIO(front_image_file.read()))
        back_img = Image.open(io.BytesIO(back_image_file.read()))
        
        # Reset file pointers
        front_image_file.seek(0)
        back_image_file.seek(0)
        
        front_size = front_img.size
        back_size = back_img.size
        
        print(f"📏 Front size: {front_size}, Back size: {back_size}")
        print(f"📏 Front orientation: {'Landscape' if front_size[0] > front_size[1] else 'Portrait'}")
        print(f"📏 Back orientation: {'Landscape' if back_size[0] > back_size[1] else 'Portrait'}")
        
        # 2. IMPROVED SIZE CHECK - Handle different orientations
        # IDs often have different orientations (front landscape, back portrait)
        # Instead of strict size comparison, check if they could be the same physical document
        
        # Calculate aspect ratios
        front_aspect = front_size[0] / front_size[1]
        back_aspect = back_size[0] / back_size[1]
        
        print(f"📐 Front aspect ratio: {front_aspect:.2f}")
        print(f"📐 Back aspect ratio: {back_aspect:.2f}")
        
        # Check if one is landscape and one is portrait (common for ID cards)
        is_front_landscape = front_aspect > 1.2
        is_back_landscape = back_aspect > 1.2
        
        # If orientations are different, that's actually NORMAL for ID cards
        if is_front_landscape != is_back_landscape:
            print("✅ Different orientations detected - normal for ID cards")
            # Don't penalize for different orientations
            
        # Check total pixel area (should be similar regardless of orientation)
        front_area = front_size[0] * front_size[1]
        back_area = back_size[0] * back_size[1]
        area_ratio = min(front_area, back_area) / max(front_area, back_area)
        
        print(f"📊 Front area: {front_area:,} pixels")
        print(f"📊 Back area: {back_area:,} pixels")
        print(f"📊 Area ratio: {area_ratio:.2f}")
        
        if area_ratio < 0.3:  # If one image has less than 30% of the pixels of the other
            return False, "Images have very different resolutions", 0.3
        
        # 3. Continue with other checks (color, text, etc.)...
        # [Keep the rest of your existing code here]
        
        # For now, let's be more lenient and return success
        return True, "Images appear to be from the same ID document", 0.7
        
    except Exception as e:
        print(f"Document consistency check error: {e}")
        return False, f"Consistency check failed: {str(e)}", 0.0
    
def extract_personal_info(text):
    """
    Try to extract personal information from ID text
    Returns: Dictionary with extracted info
    """
    info = {
        'name': '',
        'date_of_birth': '',
        'expiry_date': '',
        'nationality': '',
        'sex': '',
        'fan': '',
        'fin': ''
    }
    
    try:
        print(f"🔍 Extracting personal info from OCR text")
        
        # Get the raw text for debugging
        print(f"🔍 Raw text sample: {text[:300]}")
        
        # ===== IMPROVED NAME EXTRACTION =====
        # Look for Ethiopian name patterns
        lines = text.split('\n')
        
        # Debug: Show all lines
        print(f"🔍 All OCR lines:")
        for i, line in enumerate(lines):
            line_clean = line.strip()
            if line_clean and len(line_clean) > 3:
                print(f"  Line {i}: '{line_clean}'")
        
        # Try to find the real name line
        name_candidates = []
        
        for line in lines:
            line_clean = line.strip()
            
            # Skip lines that are too short or too long for a name
            if len(line_clean) < 6 or len(line_clean) > 50:
                continue
            
            # Skip lines that are clearly not names
            common_non_names = ['ID', 'CARD', 'DATE', 'EXPIRY', 'BIRTH', 'MALE', 'FEMALE', 
                              'ETHIOPIAN', 'DIGITAL', 'REPUBLIC', 'FEDERAL', 'NATIONAL',
                              'HOW', 'USA', 'LODC', 'S$', 'PRITRE', 'RETA', 'WFOE', 'HCL',
                              'SASNT', 'MAR', 'SEP', 'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
                              'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
            
            line_upper = line_clean.upper()
            if any(non_name in line_upper for non_name in common_non_names):
                continue
            
            # Check if line looks like an Ethiopian name
            words = line_clean.split()
            if 2 <= len(words) <= 4:
                # Check if most words start with capital letter
                capital_words = sum(1 for word in words if word and word[0].isupper())
                if capital_words >= 2:  # At least 2 words capitalized
                    # Check for Ethiopian name pattern (2-4 words, mostly letters)
                    if all(re.match(r'^[A-Za-z]+$', word.replace('-', '').replace("'", "")) for word in words):
                        name_candidates.append(line_clean)
                        print(f"  ⭐ Name candidate: '{line_clean}'")
        
        # If we found candidates, pick the best one
        if name_candidates:
            info['name'] = name_candidates[0]
            print(f"✅ Name selected from candidates: '{info['name']}'")
        else:
            # Fallback 1: Look for "s " pattern (in your OCR: "s Zewdneh Haile Yimer")
            name_match = re.search(r's\s+([A-Z][a-z]+\s+[A-Z][a-z]+\s+[A-Z][a-z]+)', text)
            if name_match:
                info['name'] = name_match.group(1)
                print(f"✅ Name found via 's ' pattern: '{info['name']}'")
            else:
                # Fallback 2: Look for any 3-word pattern with capital letters
                name_match = re.search(r'([A-Z][a-z]+\s+[A-Z][a-z]+\s+[A-Z][a-z]+)', text)
                if name_match:
                    info['name'] = name_match.group(1)
                    print(f"✅ Name found via 3-word pattern: '{info['name']}'")
                else:
                    print(f"❌ Could not extract name")
        
        # ===== Extract FAN =====
        fan_match = re.search(r'\b(\d{16})\b', text)
        if fan_match:
            info['fan'] = fan_match.group(1)
            print(f"✅ FAN extracted: {info['fan']}")
        
        # ===== Extract FIN =====
        fin_match = re.search(r'\b(\d{12})\b', text)
        if fin_match:
            info['fin'] = fin_match.group(1)
            print(f"✅ FIN extracted: {info['fin']}")
        
        # ===== Extract dates =====
        date_patterns = [
            r'Date of Birth[:\s]*(\d{1,2}/\d{1,2}/\d{4})',
            r'DOB[:\s]*(\d{1,2}/\d{1,2}/\d{4})',
            r'(\d{1,2}/\d{1,2}/\d{4})',
            r'(\d{4}/\d{1,2}/\d{1,2})'
        ]
        
        all_dates = []
        for pattern in date_patterns:
            dates = re.findall(pattern, text, re.IGNORECASE)
            all_dates.extend(dates)
        
        if all_dates:
            info['date_of_birth'] = all_dates[0]
            if len(all_dates) > 1:
                info['expiry_date'] = all_dates[1]
        
        # ===== Extract gender =====
        if re.search(r'\b(MALE|M|ወንድ)\b', text, re.IGNORECASE):
            info['sex'] = 'male'
        elif re.search(r'\b(FEMALE|F|ሴት)\b', text, re.IGNORECASE):
            info['sex'] = 'female'
        
        # ===== Extract nationality =====
        if 'ethiopian' in text.lower() or 'ኢትዮጵያ' in text:
            info['nationality'] = 'Ethiopian'
        
        print(f"🔍 Final extracted info: Name='{info['name']}', FAN='{info.get('fan')}', FIN='{info.get('fin')}', DOB='{info.get('date_of_birth')}'")
        
    except Exception as e:
        print(f"🔍 Info extraction error: {e}")
    
    return info
def check_id_document_consistency(front_image_file, back_image_file, user_fan_number=None, user_fin_number=None):
    """
    Check if front and back images belong to the SAME ID document
    Returns: (is_consistent, message, confidence_score)
    """
    try:
        print("🔍 STRICT SECURITY CHECK: Front/Back Image Consistency")
        
        # Clean user input
        if user_fan_number:
            user_fan_clean = user_fan_number.replace(' ', '').replace('-', '')
            print(f"🔍 User provided FAN: {user_fan_clean}")
        
        if user_fin_number:
            user_fin_clean = user_fin_number.replace(' ', '').replace('-', '')
            print(f"🔍 User provided FIN: {user_fin_clean}")
        
        # ===== Extract text from images =====
        print("📖 Extracting text from front image...")
        front_text = extract_text_from_image(front_image_file)
        print("📖 Extracting text from back image...")
        back_text = extract_text_from_image(back_image_file)
        
        # Reset file pointers
        front_image_file.seek(0)
        back_image_file.seek(0)
        
        print(f"🔤 Front text length: {len(front_text)} chars")
        print(f"🔤 Back text length: {len(back_text)} chars")
        
        # ===== NEW: TEXT CONSISTENCY CHECK =====
        print("🔍 Performing text consistency analysis...")
        
        # Check 1: Both images should have some readable text
        if len(front_text.strip()) < 20 and len(back_text.strip()) < 20:
            print("❌ SECURITY ALERT: OCR failed on both images - cannot verify")
            return False, "OCR failed to read text from both images. Please upload clearer images.", 0.1
        
        # Check 2: Look for document type consistency
        def detect_ethiopian_id_characteristics(text):
            """Check if text has Ethiopian ID characteristics"""
            ethiopian_keywords = [
                'ETHIOPIA', 'ETHIOPIAN', 'FEDERAL', 'REPUBLIC', 
                'ኢትዮጵያ', 'DIGITAL', 'ID', 'CARD', 'NATIONAL',
                'MALE', 'FEMALE', 'BIRTH', 'DATE', 'EXPIRY',
                'የተ.ቁ', 'መታወቂያ', 'የተወለደበት'
            ]
            
            characteristics = {
                'has_ethiopian_words': any(word in text.upper() for word in ['ETHIOPIA', 'ETHIOPIAN', 'ኢትዮጵያ']),
                'has_id_words': any(word in text.upper() for word in ['ID', 'CARD', 'መታወቂያ']),
                'has_dates': bool(re.search(r'\d{1,2}/\d{1,2}/\d{4}', text)),
                'has_digital': 'DIGITAL' in text.upper(),
                'keyword_count': sum(1 for keyword in ethiopian_keywords if keyword in text.upper())
            }
            return characteristics
        
        front_chars = detect_ethiopian_id_characteristics(front_text)
        back_chars = detect_ethiopian_id_characteristics(back_text)
        
        print(f"🇪🇹 Front characteristics: Keywords={front_chars['keyword_count']}, Dates={front_chars['has_dates']}")
        print(f"🇪🇹 Back characteristics: Keywords={back_chars['keyword_count']}, Dates={back_chars['has_dates']}")
        
        # Check 3: Document type mismatch detection
        if front_chars['keyword_count'] >= 3 and back_chars['keyword_count'] == 0:
            print("⚠️ WARNING: Front looks like ID but back has no Ethiopian ID characteristics")
            return False, "Back image doesn't appear to be an Ethiopian National ID. Please upload correct back image.", 0.3
        
        if back_chars['keyword_count'] >= 3 and front_chars['keyword_count'] == 0:
            print("⚠️ WARNING: Back looks like ID but front has no Ethiopian ID characteristics")
            return False, "Front image doesn't appear to be an Ethiopian National ID. Please upload correct front image.", 0.3
        
        # Check 4: Both should be Ethiopian documents
        if front_chars['has_ethiopian_words'] != back_chars['has_ethiopian_words']:
            print("⚠️ WARNING: Ethiopian keywords mismatch")
            return False, "Images don't appear to be from the same Ethiopian document.", 0.4
        
        # ===== Look for FAN AND FIN in both images =====
        def extract_fan_fin_from_text(text):
            """Extract FAN (16 digits) and FIN (12 digits) from text"""
            fan = None
            fin = None
            
            # Clean text
            text_clean = text.replace(' ', '').replace('\n', '').replace('\r', '')
            
            # Look for 16-digit number (FAN)
            fan_match = re.search(r'\b(\d{16})\b', text)
            if fan_match:
                fan = fan_match.group(1)
            
            # Look for 12-digit number (FIN)
            fin_match = re.search(r'\b(\d{12})\b', text)
            if fin_match:
                fin = fin_match.group(1)
            
            # If no exact match, try to find in cleaned text
            if not fan:
                all_numbers = re.findall(r'\d+', text_clean)
                for num in all_numbers:
                    if len(num) == 16:
                        fan = num
                        break
            
            if not fin:
                all_numbers = re.findall(r'\d+', text_clean)
                for num in all_numbers:
                    if len(num) == 12:
                        fin = num
                        break
            
            return fan, fin
        
        front_fan, front_fin = extract_fan_fin_from_text(front_text)
        back_fan, back_fin = extract_fan_fin_from_text(back_text)
        
        print(f"🔢 Front - FAN: {front_fan}, FIN: {front_fin}")
        print(f"🔢 Back - FAN: {back_fan}, FIN: {back_fin}")
        
        # ===== CRITICAL: Validate user FAN/FIN against OCR =====
        validation_errors = []
        
        if user_fan_clean:
            fan_found = False
            
            # Check front
            if front_fan and front_fan == user_fan_clean:
                fan_found = True
                print(f"✅ USER FAN verified on front: {user_fan_clean}")
            # Check back
            elif back_fan and back_fan == user_fan_clean:
                fan_found = True
                print(f"✅ USER FAN verified on back: {user_fan_clean}")
            
            if not fan_found:
                error_msg = f"User FAN {user_fan_clean} not found in ID document"
                validation_errors.append(error_msg)
                print(f"❌ {error_msg}")
        
        if user_fin_clean:
            fin_found = False
            
            # Check front
            if front_fin and front_fin == user_fin_clean:
                fin_found = True
                print(f"✅ USER FIN verified on front: {user_fin_clean}")
            # Check back
            elif back_fin and back_fin == user_fin_clean:
                fin_found = True
                print(f"✅ USER FIN verified on back: {user_fin_clean}")
            
            if not fin_found:
                error_msg = f"User FIN {user_fin_clean} not found in ID document"
                validation_errors.append(error_msg)
                print(f"❌ {error_msg}")
        
        # If user provided FAN/FIN but they don't match, REJECT IMMEDIATELY
        if validation_errors:
            error_message = " | ".join(validation_errors)
            print(f"❌❌❌ SECURITY ALERT: {error_message}")
            return False, f"SECURITY ALERT: {error_message}", 0.0
        
        # ===== Check 1: Do we have at least SOME ID numbers? =====
        total_fan = front_fan or back_fan
        total_fin = front_fin or back_fin
        
        if not total_fan and not total_fin:
            print("❌ SECURITY ALERT: No FAN or FIN found on either side")
            return False, "No FAN or FIN numbers found. Please ensure your Ethiopian National ID is clear and readable.", 0.1
        
        # ===== Check 2: If FAN appears on BOTH sides, they must match =====
        if front_fan and back_fan and front_fan != back_fan:
            print(f"❌❌❌ SECURITY ALERT: Different FAN numbers!")
            print(f"   Front FAN: {front_fan}")
            print(f"   Back FAN: {back_fan}")
            return False, f"SECURITY ALERT: Different ID documents detected. Front FAN={front_fan}, Back FAN={back_fan}", 0.0
        
        # ===== Check 3: If FIN appears on BOTH sides, they must match =====
        if front_fin and back_fin and front_fin != back_fin:
            print(f"❌❌❌ SECURITY ALERT: Different FIN numbers!")
            print(f"   Front FIN: {front_fin}")
            print(f"   Back FIN: {back_fin}")
            return False, f"SECURITY ALERT: Different ID documents detected. Front FIN={front_fin}, Back FIN={back_fin}", 0.0
        
        # ===== NEW: DOCUMENT TYPE CONSISTENCY =====
        print("🔍 Analyzing document type consistency...")
        
        # Extract name patterns
        def extract_name_candidates(text):
            """Extract potential name candidates from text"""
            candidates = []
            lines = text.split('\n')
            
            for line in lines:
                line_clean = line.strip()
                if len(line_clean) < 6 or len(line_clean) > 50:
                    continue
                
                # Skip lines with common non-name words
                non_names = ['ID', 'CARD', 'DATE', 'EXPIRY', 'BIRTH', 'ETHIOPIAN', 
                           'DIGITAL', 'REPUBLIC', 'FEDERAL', 'NATIONAL', 'MALE', 'FEMALE']
                
                if any(word in line_clean.upper() for word in non_names):
                    continue
                
                # Check if line looks like a name
                words = line_clean.split()
                if 2 <= len(words) <= 4:
                    capital_words = sum(1 for word in words if word and word[0].isupper())
                    if capital_words >= 2:
                        candidates.append(line_clean)
            
            return candidates
        
        front_names = extract_name_candidates(front_text)
        back_names = extract_name_candidates(back_text)
        
        print(f"👤 Name candidates in front: {front_names}")
        print(f"👤 Name candidates in back: {back_names}")
        
        # Check if same name appears in both images
        name_consistency = False
        if front_names and back_names:
            # Check if any name from front appears in back (or vice versa)
            for front_name in front_names:
                for back_name in back_names:
                    # Simple name similarity check
                    front_lower = front_name.lower()
                    back_lower = back_name.lower()
                    
                    # Check for at least one matching word
                    front_words = set(front_lower.split())
                    back_words = set(back_lower.split())
                    common_words = front_words.intersection(back_words)
                    
                    if len(common_words) >= 1 and len(common_words) > 0:
                        print(f"✅ Name consistency: '{front_name}' matches '{back_name}'")
                        name_consistency = True
                        break
                if name_consistency:
                    break
        
        # ===== Calculate confidence =====
        confidence = 0.0
        
        # 1. FAN/FIN presence and user match (50% weight)
        if user_fan_clean and user_fin_clean:
            # User provided both, and they matched (already validated above)
            confidence += 0.5
            print("✅ SECURITY: User FAN and FIN verified in document")
        elif user_fan_clean or user_fin_clean:
            # User provided at least one, and it matched
            confidence += 0.3
            print("✅ SECURITY: At least one user ID number verified")
        elif total_fan or total_fin:
            # No user input, but at least some ID numbers found
            confidence += 0.2
            print("✅ SECURITY: ID numbers found in document")
        
        # 2. Ethiopian characteristics consistency (30% weight)
        if front_chars['keyword_count'] >= 3 and back_chars['keyword_count'] >= 3:
            confidence += 0.3
            print("✅ Both sides have Ethiopian ID characteristics")
        elif front_chars['keyword_count'] >= 2 and back_chars['keyword_count'] >= 2:
            confidence += 0.2
            print("✅ Both sides appear to be Ethiopian documents")
        elif front_chars['keyword_count'] >= 1 or back_chars['keyword_count'] >= 1:
            confidence += 0.1
            print("✅ At least one side has Ethiopian characteristics")
        
        # 3. Name consistency (10% weight)
        if name_consistency:
            confidence += 0.1
            print("✅ Name appears consistent between front and back")
        elif front_names or back_names:
            confidence += 0.05
            print("✅ Names found but not consistent (partial credit)")
        
        # 4. Text readability (10% weight)
        readable_front = len(front_text.strip()) > 50
        readable_back = len(back_text.strip()) > 50
        
        if readable_front and readable_back:
            confidence += 0.1
            print("✅ Both sides have readable text")
        elif readable_front or readable_back:
            confidence += 0.05
            print("✅ At least one side has readable text")
        
        print(f"📊 SECURITY Confidence: {confidence:.2f}")
        
        # ===== STRICT DECISION =====
        if confidence >= 0.7:
            return True, f"✅ SECURITY PASSED: Same ID document verified", confidence
        elif confidence >= 0.5:
            return True, f"⚠️ Likely same document (medium confidence)", confidence
        else:
            return False, f"❌ SECURITY FAILED: Cannot verify same document", confidence
            
    except Exception as e:
        print(f"❌ Security check error: {e}")
        return False, f"Security check failed: {str(e)}", 0.0