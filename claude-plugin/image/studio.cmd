@echo off
title Kavana image studio
node "%~dp0studio.mjs" %*
if errorlevel 1 pause
