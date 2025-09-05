#!/usr/bin/env python3

import sys
import re

# Read the commit message from stdin
message = sys.stdin.read()

# Remove the Claude Code references
message = re.sub(r'🤖 Generated with \[Claude Code\]\(https://claude\.ai/code\)\s*\n?', '', message)
message = re.sub(r'Co-Authored-By: Claude <noreply@anthropic\.com>\s*\n?', '', message)

# Remove empty lines at the end
message = message.rstrip()

# Print the cleaned message
print(message)
