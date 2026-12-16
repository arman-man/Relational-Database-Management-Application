"use client";

import { useEffect, useRef, useState } from "react";
import type { SyntheticEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./page.module.css";

export default function NewAdoptionApplicationPage() {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const router = useRouter();

  useEffect(() => {
    return () => {
      if (redirectTimer.current) {
        clearTimeout(redirectTimer.current);
      }
    };
  }, []);

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || success) return;

    setError(null);
    setSuccess(false);
    setSubmitting(true);

    try {
      const payload = Object.fromEntries(new FormData(event.currentTarget));
      const response = await fetch("/api/adoption-applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result: { error?: string; ok?: boolean } = await response.json();

      if (!response.ok) {
        setError(result.error || "Unable to submit the application.");
        setSubmitting(false);
        return;
      }

      setSuccess(true);
      formRef.current?.reset();
      redirectTimer.current = setTimeout(() => {
        router.push("/dogs");
      }, 1200);
    } catch (err) {
      console.error("Application submission failed:");
      setError("A network or server error occurred. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <form ref={formRef} onSubmit={handleSubmit} className={styles.form}>
          <h1 className={styles.title}>Add Adoption Application</h1>

          {error && (
            <p role="alert" style={{ color: "red" }}>
              {error}
            </p>
          )}

          {success && (
            <p role="status" style={{ color: "green" }}>
              Application submitted successfully!
            </p>
          )}

          <div className={styles.formGroup}>
            <label htmlFor="email">Email:</label>
            <input
              type="email"
              id="email"
              name="email"
              placeholder="Email"
              required
            />

            <label htmlFor="firstName">First Name:</label>
            <input
              type="text"
              id="firstName"
              name="firstName"
              placeholder="First name"
              required
            />

            <label htmlFor="lastName">Last Name:</label>
            <input
              type="text"
              id="lastName"
              name="lastName"
              placeholder="Last name"
              required
            />

            <label htmlFor="streetAddress">Street Address:</label>
            <input
              type="text"
              id="streetAddress"
              name="streetAddress"
              placeholder="Street address"
              required
            />

            <label htmlFor="city">City:</label>
            <input type="text" id="city" name="city" required />

            <label htmlFor="state">State:</label>
            <input type="text" id="state" name="state" required />

            <label htmlFor="zipCode">ZIP Code:</label>
            <input type="text" id="zipCode" name="zipCode" required />

            <label htmlFor="phone">Phone:</label>
            <input type="tel" id="phone" name="phone" required />

            <label htmlFor="familySize">Family Size:</label>
            <input
              type="number"
              id="familySize"
              name="familySize"
              min="1"
              step="1"
              required
            />

            <label htmlFor="applicationDate">Application Date:</label>
            <input
              type="date"
              id="applicationDate"
              name="applicationDate"
              required
            />

            <button
              type="submit"
              disabled={submitting || success}
              className={styles.button}
            >
              {submitting ? "Saving..." : "Save"}
            </button>

            <Link
              href="/dogs"
              className={styles.cancelLink}
            >
              Return to Dashboard
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
