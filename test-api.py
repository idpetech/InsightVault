#!/usr/bin/env python3
"""
Test script for Wisdom Capture API
This script tests the backend API connectivity and functionality.
"""

import requests
import json
import sys
import time

BASE_URL = "http://localhost:8000"

def test_health():
    """Test the health endpoint."""
    print("🔍 Testing health endpoint...")
    try:
        response = requests.get(f"{BASE_URL}/health")
        if response.status_code == 200:
            print("✅ Health check passed")
            print(f"   Response: {response.json()}")
            return True
        else:
            print(f"❌ Health check failed: {response.status_code}")
            return False
    except requests.exceptions.ConnectionError:
        print("❌ Cannot connect to backend. Is it running on port 8000?")
        return False
    except Exception as e:
        print(f"❌ Health check error: {e}")
        return False

def test_auth():
    """Test authentication endpoints."""
    print("\n🔐 Testing authentication...")
    
    # Test user registration
    email = f"test_{int(time.time())}@example.com"
    password = "testpass123"
    
    try:
        # Register
        register_data = {
            'email': email,
            'password': password
        }
        
        response = requests.post(
            f"{BASE_URL}/api/v1/auth/register",
            data=register_data  # Using form data as expected by FastAPI
        )
        
        if response.status_code == 200:
            data = response.json()
            print("✅ Registration successful")
            print(f"   User ID: {data.get('user_id')}")
            token = data.get('access_token')
            
            # Test login
            login_response = requests.post(
                f"{BASE_URL}/api/v1/auth/login",
                data=register_data
            )
            
            if login_response.status_code == 200:
                print("✅ Login successful")
                return token
            else:
                print(f"❌ Login failed: {login_response.status_code}")
                print(f"   Response: {login_response.text}")
                return None
        else:
            print(f"❌ Registration failed: {response.status_code}")
            print(f"   Response: {response.text}")
            return None
            
    except Exception as e:
        print(f"❌ Auth test error: {e}")
        return None

def test_protected_endpoint(token):
    """Test a protected endpoint with authentication."""
    print("\n🔒 Testing protected endpoint...")
    
    try:
        headers = {
            'Authorization': f'Bearer {token}',
            'Content-Type': 'application/json'
        }
        
        response = requests.get(f"{BASE_URL}/api/v1/auth/me", headers=headers)
        
        if response.status_code == 200:
            print("✅ Protected endpoint access successful")
            print(f"   User info: {response.json()}")
            return True
        else:
            print(f"❌ Protected endpoint failed: {response.status_code}")
            return False
            
    except Exception as e:
        print(f"❌ Protected endpoint test error: {e}")
        return False

def test_cors():
    """Test CORS headers."""
    print("\n🌐 Testing CORS headers...")
    
    try:
        response = requests.options(f"{BASE_URL}/api/v1/auth/register")
        
        cors_headers = {
            'Access-Control-Allow-Origin',
            'Access-Control-Allow-Methods',
            'Access-Control-Allow-Headers'
        }
        
        found_headers = set(response.headers.keys())
        cors_present = cors_headers.intersection(found_headers)
        
        if cors_present:
            print("✅ CORS headers present")
            for header in cors_present:
                print(f"   {header}: {response.headers[header]}")
            return True
        else:
            print("⚠️  CORS headers not found (may cause frontend issues)")
            return False
            
    except Exception as e:
        print(f"❌ CORS test error: {e}")
        return False

def test_database():
    """Test database connectivity by trying to access endpoints that require DB."""
    print("\n💾 Testing database connectivity...")
    
    token = test_auth()  # This will test registration which requires DB
    if token:
        print("✅ Database connectivity confirmed (registration worked)")
        return True
    else:
        print("❌ Database connectivity issues (registration failed)")
        return False

def main():
    """Run all tests."""
    print("🧪 Wisdom Capture API Test Suite")
    print("=" * 40)
    
    tests_passed = 0
    total_tests = 5
    
    # Run tests
    if test_health():
        tests_passed += 1
    
    if test_cors():
        tests_passed += 1
    
    token = test_auth()
    if token:
        tests_passed += 1
        
        if test_protected_endpoint(token):
            tests_passed += 1
    else:
        print("⚠️  Skipping protected endpoint test (no token)")
    
    # Database test is implicit in auth test, so count it
    if token:
        tests_passed += 1
        
    # Summary
    print("\n📊 Test Results")
    print("=" * 40)
    print(f"Tests passed: {tests_passed}/{total_tests}")
    
    if tests_passed == total_tests:
        print("🎉 All tests passed! Backend is ready for frontend testing.")
        print("\nNext steps:")
        print("1. Start the frontend: cd frontend && npm run dev")
        print("2. Open http://localhost:3000")
        print("3. Click 'Enable Sync' and test voice capture")
    else:
        print("⚠️  Some tests failed. Check the backend configuration.")
        print("\nCommon fixes:")
        print("1. Ensure PostgreSQL is running")
        print("2. Check .env file configuration")
        print("3. Verify OPENAI_API_KEY is set")
        print("4. Confirm all dependencies are installed")
    
    return tests_passed == total_tests

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)