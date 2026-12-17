import request from '@/utils/request';
import { RequestMethod } from '@/store/common';

export type CategrafRemoteConfigFormat = 'toml' | 'yaml' | 'json';
export type CategrafRemoteConfigScope = 'all' | 'host' | 'group';

export interface CategrafRemoteConfig {
  id: number;
  template_id?: number;
  name: string;
  plugin: string;
  format: CategrafRemoteConfigFormat;
  content: string;
  scope_type: CategrafRemoteConfigScope;
  target_idents: string[];
  group_ids: number[];
  disabled: boolean;
  create_at?: number;
  create_by?: string;
  update_at?: number;
  update_by?: string;
}

export type CategrafRemoteConfigInput = Omit<CategrafRemoteConfig, 'id' | 'create_at' | 'create_by' | 'update_at' | 'update_by'> & { id?: number };

const CONFIG_API = '/api/n9e/categraf/configs';
const unwrap = <T,>(res: any): T => (res?.dat ?? res) as T;

export function getCategrafRemoteConfigs(params?: { query?: string; plugin?: string }): Promise<CategrafRemoteConfig[]> {
  return request(CONFIG_API, { method: RequestMethod.Get, params }).then((res) => unwrap<CategrafRemoteConfig[]>(res) || []);
}

export function addCategrafRemoteConfig(data: CategrafRemoteConfigInput): Promise<CategrafRemoteConfig> {
  return request(CONFIG_API, { method: RequestMethod.Post, data }).then((res) => unwrap<CategrafRemoteConfig>(res));
}

export function addCategrafRemoteConfigsBatch(configs: CategrafRemoteConfigInput[]): Promise<CategrafRemoteConfig[]> {
  return request(`${CONFIG_API}/batch`, { method: RequestMethod.Post, data: { configs } }).then((res) => unwrap<CategrafRemoteConfig[]>(res) || []);
}

export function updateCategrafRemoteConfig(data: CategrafRemoteConfigInput & { id: number }): Promise<any> {
  return request(CONFIG_API, { method: RequestMethod.Put, data });
}

export function deleteCategrafRemoteConfig(ids: number[]): Promise<any> {
  return request(CONFIG_API, { method: RequestMethod.Delete, data: { ids } });
}
