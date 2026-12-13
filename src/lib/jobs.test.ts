import { describe, expect, it } from 'vitest';
import { seedJobs } from './jobs';

describe('sample job catalogue', () => {
  it('contains uniquely identified records', () => {
    const ids = seedJobs.map((job) => job.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('marks every preview listing as illustrative sample data', () => {
    for (const job of seedJobs) {
      expect(job.source).toBe('Sample data');
      expect(job.posted).toBe('Sample');
      expect(job.url).toContain('example.com');
    }
  });

  it('uses supported job type and work-mode values', () => {
    for (const job of seedJobs) {
      expect(['Internship', 'Full-time']).toContain(job.type);
      expect(['Remote', 'Hybrid', 'On-site']).toContain(job.mode);
    }
  });
});
