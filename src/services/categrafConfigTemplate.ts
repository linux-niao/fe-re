import request from '@/utils/request';
import { RequestMethod } from '@/store/common';

export type CategrafTemplateScope = 'shared' | 'host';
export type CategrafTemplateFormat = 'toml' | 'yaml' | 'json';

export interface CategrafConfigTemplate {
  id: number;
  name: string;
  plugin: string;
  category: string;
  description: string;
  format: CategrafTemplateFormat;
  content: string;
  scope_type: CategrafTemplateScope;
  target_ident: string;
  built_in: boolean;
  create_at?: number;
  create_by?: string;
  update_at?: number;
  update_by?: string;
}

export type CategrafConfigTemplateInput = Omit<CategrafConfigTemplate, 'id' | 'built_in' | 'create_at' | 'create_by' | 'update_at' | 'update_by'> & { id?: number };

const API = '/api/n9e/categraf/config-templates';
const unwrap = <T,>(res: any): T => (res?.dat ?? res) as T;

export function getCategrafConfigTemplates(params?: { query?: string }): Promise<CategrafConfigTemplate[]> {
  return request(API, { method: RequestMethod.Get, params }).then((res) => unwrap<CategrafConfigTemplate[]>(res) || []);
}

export function addCategrafConfigTemplate(data: CategrafConfigTemplateInput): Promise<CategrafConfigTemplate> {
  return request(API, { method: RequestMethod.Post, data }).then((res) => unwrap<CategrafConfigTemplate>(res));
}

export function updateCategrafConfigTemplate(data: CategrafConfigTemplateInput & { id: number }): Promise<any> {
  return request(API, { method: RequestMethod.Put, data });
}

export function deleteCategrafConfigTemplates(ids: number[]): Promise<any> {
  return request(API, { method: RequestMethod.Delete, data: { ids } });
}
