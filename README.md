# Relational Database Management Application

## Overview

Developed a Docker-based application using Next.js and PostgreSQL with REST APIs, parameterized SQL queries, database transactions, and role-based access controls.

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

The application uses a web interface, server-side API routes, and a repository layer that encapsulates SQL queries and transactional operations. Shared validation logic checks input before database operations. Reporting queries perform aggregations within PostgreSQL. The development environment used Docker Compose to run the application and database services.
