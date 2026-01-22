import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function GET() {
  try {
    const result = await sql`
      SELECT id, name, updated_at
      FROM projects
      ORDER BY updated_at DESC
      LIMIT 20
    `;

    return NextResponse.json({ projects: result.rows });
  } catch (error) {
    console.error('Failed to list projects:', error);
    return NextResponse.json({ projects: [] });
  }
}
