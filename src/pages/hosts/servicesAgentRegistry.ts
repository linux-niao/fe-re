import request from '@/utils/request';
import { RequestMethod } from '@/store/common';

export interface CategrafAgent {
  id: number;
  agent_id: string;
  machine_fingerprint: string;
  identity_source: string;
  credential_status: 'active' | 'missing' | 'revoked' | 'expired' | string;
  credential_version: string;
  credential_scopes: string;
  credential_created_at: number;
  credential_expires_at: number;
  credential_revoked_at: number;
  credential_last_used_at: number;
  ident: string;
  hostname: string;
  status: 'pending' | 'active' | 'suspect' | 'offline' | 'retired' | 'revoked' | 'quarantined' | string;
  host_ip: string;
  os: string;
  arch: string;
  agent_version: string;
  group_ids: number[];
  first_seen_at: number;
  last_heartbeat_at: number;
  last_grpc_at: number;
  last_remote_write_at: number;
  enrolled_at: number;
  approved_at: number;
  approved_by: string;
  retired_at: number;
  retired_by: string;
  revoked_at: number;
}

export interface EnrollmentTicket {
  id: number;
  name: string;
  max_uses: number;
  used_count: number;
  auto_approve: boolean;
  group_ids: number[];
  expires_at: number;
  revoked_at: number;
  create_at: number;
  create_by: string;
}

export function getCategrafAgents(params?: { status?: string; query?: string }): Promise<CategrafAgent[]> {
  return request('/api/n9e/categraf/agents', {
    method: RequestMethod.Get,
    params,
  }).then((res) => res.dat || []);
}

export function getCategrafEnrollmentTickets(): Promise<EnrollmentTicket[]> {
  return request('/api/n9e/categraf/enrollment-tickets', {
    method: RequestMethod.Get,
  }).then((res) => res.dat || []);
}

export function createCategrafEnrollmentTicket(data: {
  name: string;
  max_uses: number;
  ttl_seconds: number;
  auto_approve: boolean;
  group_ids: number[];
}): Promise<{ ticket: EnrollmentTicket; token: string }> {
  return request('/api/n9e/categraf/enrollment-tickets', {
    method: RequestMethod.Post,
    data,
  }).then((res) => res.dat);
}

export function revokeCategrafEnrollmentTicket(id: number) {
  return request(`/api/n9e/categraf/enrollment-tickets/${id}`, {
    method: RequestMethod.Delete,
  });
}

export function approveCategrafAgent(agentId: string) {
  return request(`/api/n9e/categraf/agents/${encodeURIComponent(agentId)}/approve`, {
    method: RequestMethod.Post,
  });
}

export function retireCategrafAgent(agentId: string) {
  return request(`/api/n9e/categraf/agents/${encodeURIComponent(agentId)}/retire`, {
    method: RequestMethod.Post,
  });
}
