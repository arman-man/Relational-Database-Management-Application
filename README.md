# Relational Database Management Application

## Overview

A collaborative database application focused on relational data management, transactional operations, access controls, and reporting. The application combines a Next.js interface and server-side API routes with a PostgreSQL database.

## Technology Stack

| Component | Technology |
| --- | --- |
| Application | Next.js, React |
| Languages | TypeScript, JavaScript, SQL |
| Database | PostgreSQL |
| Database access | node-postgres (pg) |
| Input validation | Zod |
| Development environment | Docker, Docker Compose |
| Version control | Git |

## Technical Features

- Relational data storage and structured record management.
- Parameterized SQL queries for database operations.
- Database transactions with commit and rollback handling.
- Server-side API routes for application and database interaction.
- Role-based authorization checks for restricted operations.
- Input validation, business-rule enforcement, and error handling.
- SQL-based reporting using joins, aggregations, and common table expressions.
- Component-level testing of application update behavior.

## Architecture

The application uses a web interface, server-side API routes, and a repository layer that encapsulates SQL queries and transactional operations. Shared validation logic checks input before database operations. Reporting queries perform aggregations within PostgreSQL. The original development environment used Docker Compose to run the application and database services.

## Project Status

The project was developed and tested locally using Docker Compose. This reference copy is not configured to run.
