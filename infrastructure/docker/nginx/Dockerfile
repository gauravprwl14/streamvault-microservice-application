FROM alfg/nginx-rtmp:latest

# Copy custom nginx configuration
COPY nginx.conf /etc/nginx/nginx.conf

# Create directories for storage
RUN mkdir -p /app/storage/videos \
    /app/storage/thumbnails \
    /app/storage/recordings \
    /app/storage/processed \
    /opt/data/hls

# Expose ports
EXPOSE 1935 80

# Override entrypoint to use our config directly
ENTRYPOINT ["nginx"]
CMD ["-c", "/etc/nginx/nginx.conf"]
