"use client";

import { useEffect, useState } from "react";
import styles from "./page.module.css";
import Link from "next/link";

type Application = {
  email: string;
  application_date: string;
  first_name: string;
  last_name: string;
  street_address: string;
  city: string;
  state: string;
  zip_code: string;
  phone: string;
  family_size: number;
};

export default function ApplicationReviewPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function fetchPendingApplications() {
    const response = await fetch("/api/adoption-applications", {
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error("Failed to retrieve pending applications.");
    }

    const data = await response.json();
    const rows = Array.isArray(data) ? data : data.applications;

    if (!Array.isArray(rows)) {
      throw new Error("API did not return an applications array.");
    }

    setApplications(rows);
  }

  useEffect(() => {
    async function loadApplications() {
      try {
        await fetchPendingApplications();
      } catch (err) {
        console.error("Error loading applications:");
        setError("Unable to load pending applications.");
      } finally {
        setLoading(false);
      }
    }

    loadApplications();
  }, []);

  async function handleDecision(
    email: string,
    applicationDate: string,
    decision: "approve" | "reject"
  ) {
    const actionKey = `${email}-${applicationDate}-${decision}`;

    if (submitting !== null) return;

    setError(null);
    setSuccess(null);
    setSubmitting(actionKey);

    try {
      const response = await fetch("/api/adoption-applications/review", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          applicationDate,
          decision,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error ?? "Unable to review application.");
        if (response.status === 409) {
          await fetchPendingApplications().catch(() => {});
        }
        return;
      }

      setSuccess(
        decision === "approve"
          ? "Application approved successfully."
          : "Application rejected successfully."
      );

      try {
        await fetchPendingApplications();
      } catch (refreshErr) {
        console.error("Failed to refresh pending applications:");
      }
    } catch (err) {
      console.error("Application review failed:");
      setError("A network or server error occurred. Please try again.");
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1>Pending Adoption Applications</h1>

        {error && (
          <p role="alert" style={{ color: "red" }}>
            {error}
          </p>
        )}

        {success && (
          <p role="status" style={{ color: "green" }}>
            {success}
          </p>
        )}

        {loading ? (
          <p>Loading pending applications...</p>
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Adopter Email</th>
                  <th>Application Date</th>
                  <th>First Name</th>
                  <th>Last Name</th>
                  <th>Street Address</th>
                  <th>City</th>
                  <th>State</th>
                  <th>Zip Code</th>
                  <th>Phone</th>
                  <th>Family Size</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {applications.length === 0 ? (
                  <tr>
                    <td colSpan={11}>No applications pending approval.</td>
                  </tr>
                ) : (
                  applications.map((app) => {
                    const approveKey = `${app.email}-${app.application_date}-approve`;
                    const rejectKey = `${app.email}-${app.application_date}-reject`;
                    return (
                      <tr key={`${app.email}-${app.application_date}`}>
                        <td>{app.email}</td>
                        <td>{app.application_date}</td>
                        <td>{app.first_name}</td>
                        <td>{app.last_name}</td>
                        <td>{app.street_address}</td>
                        <td>{app.city}</td>
                        <td>{app.state}</td>
                        <td>{app.zip_code}</td>
                        <td>{app.phone}</td>
                        <td>{app.family_size}</td>

                        <td>
                          <button
                            type="button"
                            disabled={submitting !== null}
                            onClick={() =>
                              handleDecision(
                                app.email,
                                app.application_date,
                                "approve"
                              )
                            }
                            className={styles.button}
                          >
                            {submitting === approveKey
                              ? "Processing..."
                              : "Approve"}
                          </button>

                          <button
                            type="button"
                            disabled={submitting !== null}
                            onClick={() =>
                              handleDecision(
                                app.email,
                                app.application_date,
                                "reject"
                              )
                            }
                            className={styles.button}
                          >
                            {submitting === rejectKey
                              ? "Processing..."
                              : "Reject"}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ marginTop: "20px" }}>
          <Link
            href="/dogs"
            className={styles.button}
            style={{
              display: "inline-block",
              width: "auto",
              textDecoration: "none",
            }}
          >
            Return to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
