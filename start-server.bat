@echo off
php -d upload_max_filesize=80M -d post_max_size=80M -d max_execution_time=120 -S localhost:8000 -t "%~dp0"
