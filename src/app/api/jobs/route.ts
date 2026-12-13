import { NextResponse } from 'next/server';
import { seedJobs } from '@/lib/jobs';
// Sample data only. Replace with compliant provider adapters for live vacancies.
export async function GET() {
  return NextResponse.json({ jobs: seedJobs, notice: 'Sample records only. Configure job-source integrations to fetch live vacancies.' });
}
