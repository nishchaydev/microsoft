import sys
import os
import sqlite3
import re
from pathlib import Path

# Try to import Anthropic, but fallback gracefully if not present
try:
    from anthropic import Anthropic
    HAS_ANTHROPIC = True
except ImportError:
    HAS_ANTHROPIC = False

def get_decisions(db_path):
    if not os.path.exists(db_path):
        print(f"Warning: Database not found at {db_path}. No decisions to enforce.")
        return []
    
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT title, description, context FROM decisions")
        decisions = cursor.fetchall()
        return decisions
    except sqlite3.OperationalError:
        print("Warning: Could not query 'decisions' table. Are there no decisions recorded?")
        return []
    finally:
        conn.close()

def mock_evaluate_code(code_content, decisions):
    """
    Mock logic for the hackathon demo.
    It checks if the code uses 'var' or 'alert' or misses a 'token'.
    In a real scenario, this would be a full LLM call.
    """
    violations = []
    
    # Mocking some decision checks
    has_var = bool(re.search(r'\bvar\b', code_content))
    has_alert = bool(re.search(r'\balert\(', code_content))
    
    for title, desc, ctx in decisions:
        if "var" in desc.lower() and has_var:
            violations.append(f"Violation: '{title}' - {desc}")
        if "alert" in desc.lower() and has_alert:
            violations.append(f"Violation: '{title}' - {desc}")
            
    # Hackathon Demo specific: If no DB decisions match but 'var' is found, flag it anyway
    # to demonstrate the tool working even if the DB is empty
    if has_var and not violations:
        violations.append("Violation: 'Strict Mode Enforcement' - Use of 'var' is prohibited. Use 'let' or 'const'.")

    return violations

def ai_evaluate_code(code_content, decisions, api_key):
    """
    True Agentic execution using Claude.
    """
    client = Anthropic(api_key=api_key)
    
    decisions_text = "\n".join([f"- {title}: {desc} ({ctx})" for title, desc, ctx in decisions])
    
    prompt = f"""
    You are an Automated Code Auditor Agent.
    Your job is to read the following code changes and determine if they violate any of these organizational decisions:
    
    {decisions_text}
    
    Code to audit:
    ```
    {code_content}
    ```
    
    If the code violates a decision, reply with "VIOLATION:" followed by the decision title and why.
    If the code is fine, reply with "PASS".
    """
    
    response = client.messages.create(
        model="claude-3-haiku-20240307",
        max_tokens=300,
        messages=[{"role": "user", "content": prompt}]
    )
    
    output = response.content[0].text
    if "VIOLATION:" in output:
        return [output.strip()]
    return []

def main():
    if len(sys.argv) < 2:
        print("Usage: python enforce.py <path_to_code_file>")
        sys.exit(1)
        
    file_path = sys.argv[1]
    if not os.path.exists(file_path):
        print(f"Error: File '{file_path}' not found.")
        sys.exit(1)
        
    with open(file_path, 'r', encoding='utf-8') as f:
        code_content = f.read()

    # Locate DB (assuming script is run from project root)
    db_path = os.path.join(os.getcwd(), "backend", "shadowmap.db")
    decisions = get_decisions(db_path)
    
    # Check for API Key in environment or .env.local
    api_key = os.environ.get("ANTHROPIC_API_KEY")
    if not api_key:
        env_file = os.path.join(os.getcwd(), "backend", ".env.local")
        if os.path.exists(env_file):
            with open(env_file, 'r') as f:
                for line in f:
                    if line.startswith("ANTHROPIC_API_KEY="):
                        api_key = line.strip().split("=", 1)[1]
                        break

    print(f"ShadowMap Agent: Auditing '{file_path}' against {len(decisions)} recorded decisions...")

    if api_key and HAS_ANTHROPIC:
        print("LLM Engine: Active (Anthropic)")
        violations = ai_evaluate_code(code_content, decisions, api_key)
    else:
        print("LLM Engine: Inactive (Using Mock Evaluator for Demo)")
        violations = mock_evaluate_code(code_content, decisions)
        
    if violations:
        print("\n" + "="*50)
        print("DECISION VIOLATION DETECTED")
        print("="*50)
        for v in violations:
            print(v)
        print("="*50)
        print("Action: PR BLOCKED. Please revise your code to adhere to organizational decisions.")
        sys.exit(1)
    else:
        print("\nCode compliant. No decision violations detected. PR Approved.")
        sys.exit(0)

if __name__ == "__main__":
    main()
