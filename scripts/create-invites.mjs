#!/usr/bin/env node
import { createClient } from '@trpc/client';
import fetch from 'node-fetch';

const client = createClient({
  links: [
    httpBatchLink({
      url: 'http://localhost:3000/api/trpc',
      fetch,
    }),
  ],
});

async function createInvites() {
  try {
    // Create first invite code
    const code1 = await client.admin.createInvite.mutate({
      uses: 1,
      expiryDays: 30,
      label: 'Test Invite 1',
    });

    // Create second invite code
    const code2 = await client.admin.createInvite.mutate({
      uses: 1,
      expiryDays: 30,
      label: 'Test Invite 2',
    });

    console.log('✅ Invite codes created successfully!');
    console.log(`Code 1: ${code1.code}`);
    console.log(`Code 2: ${code2.code}`);
    console.log(`\nInvite URLs:`);
    console.log(`1. http://localhost:3000/invite?code=${code1.code}`);
    console.log(`2. http://localhost:3000/invite?code=${code2.code}`);
  } catch (error) {
    console.error('❌ Failed to create invite codes:', error);
    process.exit(1);
  }
}

createInvites();
