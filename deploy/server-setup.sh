#!/usr/bin/env bash
# One-time setup for a fresh Ubuntu 24.04 server (AWS EC2). Paste it into the instance's
# "User data" box when launching, or run it once with sudo.
set -euo pipefail

# Docker and the compose plugin
apt-get update
apt-get install -y ca-certificates curl git
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" > /etc/apt/sources.list.d/docker.list
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
usermod -aG docker ubuntu

# 2 GB swap so the app can be built on a small server
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo "/swapfile none swap sw 0 0" >> /etc/fstab
fi

# The code
if [ ! -d /opt/yapsplain ]; then
  git clone https://github.com/rohitdsr17-hub/yapsplain.git /opt/yapsplain
  cp /opt/yapsplain/deploy/.env.example /opt/yapsplain/deploy/.env
  chown -R ubuntu:ubuntu /opt/yapsplain
fi
echo "Server ready. GitHub Actions writes deploy/.env and deploys on the next run."
