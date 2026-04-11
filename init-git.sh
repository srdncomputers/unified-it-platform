#!/bin/bash
# Run this once to initialize git
cd "$(dirname "$0")"
git init
git add .
git commit -m "Initial commit - SRDN Unified IT Intelligence Platform v1.0"
echo "Git initialized!"
