import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import moment from 'moment';
import {
  Alert,
  Button,
  Card,
  Input,
  message,
  Modal,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

import { CommonStateContext } from '@/App';
import {
  addCategrafRemoteConfig,
  addCategrafRemoteConfigsBatch,
  CategrafRemoteConfig,
  CategrafRemoteConfigInput,
  deleteCategrafRemoteConfig,
  getCategrafRemoteConfigs,
  updateCategrafRemoteConfig,
} from '@/services/categrafRemoteConfig';

import { NS } from '@/pages/hosts/constants';
import PageLayout from '@/components/pageLayout';
import { getCategrafAgents, CategrafAgent } from '@/pages/hosts/servicesAgentRegistry';
import { CategrafConfigTemplate, getCategrafConfigTemplates } from '@/services/categrafConfigTemplate';

const { Text } = Typography;
const { Option } = Select;

interface EditorState {
  id?: number;
  name: string;
  plugin: string;
  format: 'toml' | 'yaml' | 'json';
  content: string;
  scope_type: 'all' | 'host' | 'group';
  target_idents: string[];
  group_ids: number[];
  disabled: boolean;
  selected_template_ids: number[];
  template_contents: Record<string, string>;
}

const EMPTY_EDITOR: EditorState = {
  name: '',
  plugin: '',
  format: 'toml',
  content: '',
  scope_type: 'host',
  target_idents: [],
  group_ids: [],
  disabled: false,
  selected_template_ids: [],
  template_contents: {},
};

export default function CategrafRemoteConfigsPage() {
  const { t } = useTranslation(NS);
  const { busiGroups = [], profile } = useContext(CommonStateContext);
  const isAdmin = !!profile?.admin || !!profile?.roles?.includes('Admin');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<CategrafRemoteConfig[]>([]);
  const [registeredAgents, setRegisteredAgents] = useState<CategrafAgent[]>([]);
  const [templates, setTemplates] = useState<CategrafConfigTemplate[]>([]);
  const [agentsLoading, setAgentsLoading] = useState(false);
  const [editorVisible, setEditorVisible] = useState(false);
  const [editor, setEditor] = useState<EditorState>(EMPTY_EDITOR);
  const [updatingId, setUpdatingId] = useState<number>();
  const selectedTemplates = useMemo(() => editor.selected_template_ids.map((id) => templates.find((item) => item.id === id)).filter(Boolean) as CategrafConfigTemplate[], [editor.selected_template_ids, templates]);

  // 只允许把配置投放给已经完成注册/审批的 Agent 所属业务组。
  // Offline/Suspect 仍然属于已注册身份；Pending/Retired/Revoked/Quarantined 不纳入新配置目标。
  const eligibleAgents = useMemo(
    () => registeredAgents.filter((agent) => ['active', 'suspect', 'offline'].includes(agent.status)),
    [registeredAgents],
  );
  const hostOptions = useMemo(() => {
    const byIdent = new Map<string, { value: string; label: string }>();
    eligibleAgents.forEach((agent) => {
      if (!agent.ident) return;
      if (!byIdent.has(agent.ident)) {
        const displayName = agent.hostname && agent.hostname !== agent.ident ? `${agent.ident} (${agent.hostname})` : agent.ident;
        const suffix = agent.host_ip ? ` · ${agent.host_ip}` : '';
        byIdent.set(agent.ident, { value: agent.ident, label: `${displayName}${suffix}` });
      }
    });
    // 编辑旧配置时保留已选但当前不再在线/注册的 ident，避免无法查看和保存历史配置。
    editor.target_idents.forEach((ident) => {
      if (ident && !byIdent.has(ident)) byIdent.set(ident, { value: ident, label: `${ident} (${t('categraf_remote.host_not_currently_registered')})` });
    });
    return Array.from(byIdent.values());
  }, [eligibleAgents, editor.target_idents, t]);
  const registeredGroupIds = useMemo(() => {
    const ids = new Set<number>();
    eligibleAgents.forEach((agent) => (agent.group_ids || []).forEach((id) => ids.add(Number(id))));
    return ids;
  }, [eligibleAgents]);
  const groupOptions = useMemo(() => {
    const optionMap = new Map<number, { value: number; label: string }>();
    busiGroups.forEach((item) => {
      if (registeredGroupIds.has(Number(item.id)) || editor.group_ids.includes(Number(item.id))) {
        optionMap.set(Number(item.id), { value: Number(item.id), label: item.name });
      }
    });
    editor.group_ids.forEach((id) => {
      if (!optionMap.has(Number(id))) optionMap.set(Number(id), { value: Number(id), label: `${t('categraf_remote.unknown_group')} (${id})` });
    });
    return Array.from(optionMap.values());
  }, [busiGroups, registeredGroupIds, editor.group_ids, t]);
  const groupNameMap = useMemo(() => {
    const result: Record<number, string> = {};
    busiGroups.forEach((item) => {
      result[item.id] = item.name;
    });
    return result;
  }, [busiGroups]);

  const loadConfigs = useCallback(async (query = '') => {
    setLoading(true);
    try {
      const data = await getCategrafRemoteConfigs(query ? { query } : undefined);
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      // request interceptor shows the server error; keep current rows visible.
      console.error('load Categraf remote configs failed', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadRegisteredAgents = useCallback(async () => {
    setAgentsLoading(true);
    try {
      const [data, templateRows] = await Promise.all([getCategrafAgents(), getCategrafConfigTemplates()]);
      setRegisteredAgents(Array.isArray(data) ? data : []);
      setTemplates(Array.isArray(templateRows) ? templateRows : []);
    } catch (err) {
      console.error('load registered Categraf agents failed', err);
      message.error(t('categraf_remote.load_agents_failed'));
    } finally {
      setAgentsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (!isAdmin) return;
    loadConfigs('');
    loadRegisteredAgents();
  }, [isAdmin, loadConfigs, loadRegisteredAgents]);

  const openCreate = () => {
    setEditor({ ...EMPTY_EDITOR, scope_type: 'host' });
    setEditorVisible(true);
  };

  const openEdit = (record: CategrafRemoteConfig) => {
    setEditor({
      id: record.id,
      name: record.name,
      plugin: record.plugin,
      format: record.format,
      content: record.content,
      scope_type: record.scope_type,
      target_idents: record.target_idents || [],
      group_ids: record.group_ids || [],
      disabled: !!record.disabled,
      selected_template_ids: [],
      template_contents: {},
    });
    setEditorVisible(true);
  };

  const updateEditor = (patch: Partial<EditorState>) => {
    setEditor((current) => ({ ...current, ...patch }));
  };

  const saveConfig = async () => {
    const name = editor.name.trim();
    if (editor.selected_template_ids.length > 0 && !editor.id) {
      const selected = templates.filter((item) => editor.selected_template_ids.includes(item.id));
      if (selected.length !== editor.selected_template_ids.length) {
        message.warning(t('categraf_templates.selection_changed'));
        return;
      }
      const sharedTemplates = selected.filter((item) => item.scope_type !== 'host');
      if (sharedTemplates.length > 0 && editor.scope_type === 'host' && editor.target_idents.length === 0) {
        message.warning(t('categraf_remote.validation_hosts'));
        return;
      }
      if (sharedTemplates.length > 0 && editor.scope_type === 'group' && editor.group_ids.length === 0) {
        message.warning(t('categraf_remote.validation_groups'));
        return;
      }
      const knownAgentIdents = new Set(eligibleAgents.map((agent) => agent.ident));
      const missingHostTemplate = selected.find((item) => item.scope_type === 'host' && !knownAgentIdents.has(item.target_ident));
      if (missingHostTemplate) {
        message.error(t('categraf_templates.host_template_target_unavailable', { host: missingHostTemplate.target_ident }));
        return;
      }
      const payloads: CategrafRemoteConfigInput[] = selected.map((template) => {
        const hostScoped = template.scope_type === 'host';
        const configName = name ? `${name} - ${template.name}` : template.name;
        return {
          name: configName,
          plugin: template.plugin,
          template_id: template.id,
          format: template.format,
          content: (editor.template_contents[String(template.id)] || template.content).trim(),
          scope_type: hostScoped ? 'host' : editor.scope_type,
          target_idents: hostScoped ? [template.target_ident] : (editor.scope_type === 'host' ? editor.target_idents : []),
          group_ids: !hostScoped && editor.scope_type === 'group' ? editor.group_ids : [],
          disabled: editor.disabled,
        };
      });
      if (payloads.some((item) => !item.content)) {
        message.warning(t('categraf_remote.validation_required'));
        return;
      }
      setSaving(true);
      try {
        await addCategrafRemoteConfigsBatch(payloads);
        message.success(t('categraf_templates.batch_create_success', { count: payloads.length }));
        setEditorVisible(false);
        await loadConfigs('');
      } catch (err) {
        console.error('batch create Categraf remote configs failed', err);
      } finally {
        setSaving(false);
      }
      return;
    }

    const plugin = editor.plugin.trim().toLowerCase();
    const content = editor.content.trim();
    if (!name || !plugin || !content) {
      message.warning(t('categraf_remote.validation_required'));
      return;
    }
    if (!/^[a-z][a-z0-9_]{0,63}$/.test(plugin)) {
      message.warning(t('categraf_remote.validation_plugin'));
      return;
    }
    if (editor.scope_type === 'host' && editor.target_idents.length === 0) {
      message.warning(t('categraf_remote.validation_hosts'));
      return;
    }
    if (editor.scope_type === 'group' && editor.group_ids.length === 0) {
      message.warning(t('categraf_remote.validation_groups'));
      return;
    }

    const payload: CategrafRemoteConfigInput = {
      name,
      plugin,
      format: editor.format,
      content,
      scope_type: editor.scope_type,
      target_idents: editor.scope_type === 'host' ? editor.target_idents : [],
      group_ids: editor.scope_type === 'group' ? editor.group_ids : [],
      disabled: editor.disabled,
    };

    setSaving(true);
    try {
      if (editor.id) {
        await updateCategrafRemoteConfig({ ...payload, id: editor.id });
        message.success(t('categraf_remote.update_success'));
      } else {
        await addCategrafRemoteConfig(payload);
        message.success(t('categraf_remote.create_success'));
      }
      setEditorVisible(false);
      await loadConfigs('');
    } catch (err) {
      console.error('save Categraf remote config failed', err);
    } finally {
      setSaving(false);
    }
  };

  const updateSelectedTemplates = (ids: number[]) => {
    const selected = templates.filter((item) => ids.includes(item.id));
    const contentMap: Record<string, string> = {};
    selected.forEach((item) => {
      contentMap[String(item.id)] = editor.template_contents[String(item.id)] ?? item.content;
    });
    // Host-scoped custom templates always deploy to their bound ident. They
    // must not mutate the general scope/host selection used by shared templates.
    updateEditor({ selected_template_ids: ids, template_contents: contentMap });
  };

  const toggleConfig = async (record: CategrafRemoteConfig, enabled: boolean) => {
    setUpdatingId(record.id);
    try {
      await updateCategrafRemoteConfig({
        id: record.id,
        name: record.name,
        plugin: record.plugin,
        format: record.format,
        content: record.content,
        scope_type: record.scope_type,
        target_idents: record.target_idents || [],
        group_ids: record.group_ids || [],
        disabled: !enabled,
      });
      message.success(enabled ? t('categraf_remote.enabled_success') : t('categraf_remote.disabled_success'));
      await loadConfigs('');
    } catch (err) {
      console.error('toggle Categraf remote config failed', err);
    } finally {
      setUpdatingId(undefined);
    }
  };

  const removeConfig = (record: CategrafRemoteConfig) => {
    Modal.confirm({
      title: t('categraf_remote.delete_title'),
      content: t('categraf_remote.delete_confirm', { name: record.name }),
      okText: t('common:btn.delete'),
      cancelText: t('common:btn.cancel'),
      okButtonProps: { danger: true },
      onOk: async () => {
        await deleteCategrafRemoteConfig([record.id]);
        message.success(t('categraf_remote.delete_success'));
        await loadConfigs('');
      },
    });
  };


  const scopeLabel = (record: CategrafRemoteConfig) => {
    if (record.scope_type === 'all') return t('categraf_remote.scope_all');
    if (record.scope_type === 'group') {
      return (record.group_ids || []).map((id) => groupNameMap[id] || String(id)).join(', ') || '-';
    }
    return t('categraf_remote.scope_host_count', { count: (record.target_idents || []).length });
  };

  const columns = [
    {
      title: t('categraf_remote.name'),
      dataIndex: 'name',
      key: 'name',
      width: 180,
      render: (value: string, record: CategrafRemoteConfig) => (
        <Space direction='vertical' size={0}>
          <Text strong>{value}</Text>
          <Text type='secondary' className='text-xs'>
            {record.update_by || record.create_by || '-'}
          </Text>
        </Space>
      ),
    },
    {
      title: t('categraf_remote.plugin'),
      dataIndex: 'plugin',
      key: 'plugin',
      width: 120,
      render: (value: string) => <Tag color='blue'>{value}</Tag>,
    },
    {
      title: t('categraf_remote.format'),
      dataIndex: 'format',
      key: 'format',
      width: 80,
      render: (value: string) => value.toUpperCase(),
    },
    {
      title: t('categraf_remote.scope'),
      key: 'scope',
      width: 200,
      render: (_: any, record: CategrafRemoteConfig) => (
        <Tooltip title={record.scope_type === 'host' ? (record.target_idents || []).join(', ') : undefined}>
          <span>{scopeLabel(record)}</span>
        </Tooltip>
      ),
    },
    {
      title: t('categraf_remote.status'),
      dataIndex: 'disabled',
      key: 'status',
      width: 110,
      render: (disabled: boolean, record: CategrafRemoteConfig) => (
        <Space size={6}>
          <Switch
            size='small'
            checked={!disabled}
            loading={updatingId === record.id}
            onChange={(checked) => toggleConfig(record, checked)}
          />
          <Text type={disabled ? 'secondary' : 'success'}>{disabled ? t('categraf_remote.disabled') : t('categraf_remote.enabled')}</Text>
        </Space>
      ),
    },
    {
      title: t('categraf_remote.updated_at'),
      dataIndex: 'update_at',
      key: 'update_at',
      width: 155,
      render: (value?: number) => (value ? moment.unix(value).format('YYYY-MM-DD HH:mm:ss') : '-'),
    },
    {
      title: t('common:table.operations'),
      key: 'actions',
      fixed: 'right' as const,
      width: 116,
      render: (_: any, record: CategrafRemoteConfig) => (
        <Space size={4}>
          <Tooltip title={t('common:btn.edit')}>
            <Button size='small' type='text' icon={<EditOutlined />} onClick={() => openEdit(record)} />
          </Tooltip>
          <Tooltip title={t('common:btn.delete')}>
            <Button size='small' type='text' danger icon={<DeleteOutlined />} onClick={() => removeConfig(record)} />
          </Tooltip>
        </Space>
      ),
    },
  ];

  if (!isAdmin) return null;

  return (
    <PageLayout title={t('categraf_remote.title')}>
      <div className='n9e h-full overflow-auto p-4'>
        <Card bordered={false}>
          <Space direction='vertical' size={16} className='w-full'>
            <Alert
              type='info'
              showIcon
              message={t('categraf_remote.channel_title')}
              description={t('categraf_remote.channel_description')}
            />
            <div className='flex flex-wrap items-center justify-between gap-3'>
              <Input.Search
                allowClear
                placeholder={t('categraf_remote.search_placeholder')}
                style={{ width: 360, maxWidth: '100%' }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onSearch={(value) => loadConfigs(value)}
              />
              <Text type='secondary'>
                {t('categraf_remote.registered_targets_summary', { hosts: eligibleAgents.length, groups: registeredGroupIds.size })}
              </Text>
            </div>
            <div className='flex flex-wrap items-center justify-between gap-3 border-b pb-3'>
              <div className='min-w-0'>
                <Text strong>{t('categraf_remote.list_title')}</Text>
                <div className='mt-1'>
                  <Text type='secondary'>{t('categraf_remote.list_help')}</Text>
                </div>
              </div>
              <Space wrap>
                <Button
                  icon={<ReloadOutlined />}
                  onClick={() => { loadConfigs(''); loadRegisteredAgents(); }}
                  loading={loading || agentsLoading}
                >
                  {t('common:btn.reload')}
                </Button>
                <Button type='primary' icon={<PlusOutlined />} onClick={openCreate}>
                  {t('categraf_remote.add')}
                </Button>
              </Space>
            </div>
            <Table<CategrafRemoteConfig>
            rowKey='id'
            size='small'
            loading={loading}
            columns={columns as any}
            dataSource={rows}
            pagination={{ pageSize: 10, showSizeChanger: true, showTotal: (total) => t('common:table.total', { total }) }}
            scroll={{ x: 980 }}
            />
          </Space>
        </Card>
      </div>

      <Modal
        title={editor.id ? t('categraf_remote.edit_title') : t('categraf_remote.add_title')}
        visible={editorVisible}
        width={860}
        onCancel={() => setEditorVisible(false)}
        onOk={saveConfig}
        confirmLoading={saving}
        okText={t('common:btn.save')}
        cancelText={t('common:btn.cancel')}
        destroyOnClose
      >
        <div className='grid grid-cols-2 gap-3'>
          <div>
            <Text strong>{t('categraf_remote.name')}</Text>
            <Input className='mt-1' value={editor.name} maxLength={191} onChange={(e) => updateEditor({ name: e.target.value })} />
          </div>
          {!editor.id && (
            <div className='col-span-2'>
              <Text strong>{t('categraf_templates.select_templates')}</Text>
              <Select
                className='w-full mt-1'
                mode='multiple'
                showSearch
                allowClear
                optionFilterProp='label'
                filterOption={(input, option) => String(option?.label || '').toLowerCase().includes(input.toLowerCase())}
                value={editor.selected_template_ids}
                onChange={updateSelectedTemplates}
                options={templates.map((item) => ({
                  value: item.id,
                  label: `${item.name} · ${item.plugin} · ${item.category}${item.scope_type === 'host' ? ` · ${item.target_ident}` : ''}`,
                }))}
                placeholder={t('categraf_templates.select_templates_placeholder')}
              />
              <Text type='secondary'>{t('categraf_templates.multi_select_help')}</Text>
            </div>
          )}
          {editor.selected_template_ids.length === 0 && (
            <>
              <div>
                <Text strong>{t('categraf_remote.plugin')}</Text>
                <Input className='mt-1' value={editor.plugin} placeholder='mysql / redis / nginx' onChange={(e) => updateEditor({ plugin: e.target.value })} />
              </div>
              <div>
                <Text strong>{t('categraf_remote.format')}</Text>
                <Select className='w-full mt-1' value={editor.format} onChange={(value) => updateEditor({ format: value })}>
                  <Option value='toml'>TOML</Option>
                  <Option value='yaml'>YAML</Option>
                  <Option value='json'>JSON</Option>
                </Select>
              </div>
            </>
          )}
          {(editor.selected_template_ids.length === 0 || selectedTemplates.some((item) => item.scope_type !== 'host')) && (
            <div>
              <Text strong>{t('categraf_remote.scope')}</Text>
              <Select className='w-full mt-1' value={editor.scope_type} onChange={(value) => updateEditor({ scope_type: value })}>
                <Option value='all'>{t('categraf_remote.scope_all')}</Option>
                <Option value='host'>{t('categraf_remote.scope_host')}</Option>
                <Option value='group'>{t('categraf_remote.scope_group')}</Option>
              </Select>
            </div>
          )}
          {editor.selected_template_ids.length > 0 && selectedTemplates.length > 0 && selectedTemplates.every((item) => item.scope_type === 'host') && (
            <div className='col-span-2'>
              <Alert type='info' showIcon message={t('categraf_templates.host_template_scope_hint')} />
            </div>
          )}
          {editor.scope_type === 'all' && (editor.selected_template_ids.length === 0 || selectedTemplates.some((item) => item.scope_type !== 'host')) && (
            <div className='col-span-2'>
              <Alert type='warning' showIcon message={t('categraf_remote.scope_all_warning')} />
            </div>
          )}
          {editor.scope_type === 'host' && (editor.selected_template_ids.length === 0 || selectedTemplates.some((item) => item.scope_type !== 'host')) && (
            <div className='col-span-2'>
              <div className='mb-1 flex items-center justify-between'>
                <Text strong>{t('categraf_remote.target_idents')}</Text>
                <Text type='secondary'>{t('categraf_remote.registered_hosts_only')}</Text>
              </div>
              <Select
                className='w-full mt-1'
                mode='multiple'
                showSearch
                allowClear
                optionFilterProp='label'
                filterOption={(input, option) => String(option?.label || '').toLowerCase().includes(input.toLowerCase())}
                value={editor.target_idents}
                options={hostOptions}
                loading={agentsLoading}
                onChange={(value: string[]) => updateEditor({ target_idents: value })}
                placeholder={t('categraf_remote.target_idents_placeholder')}
                maxTagCount='responsive'
              />
              {eligibleAgents.length === 0 && <Alert className='mt-2' type='warning' showIcon message={t('categraf_remote.no_registered_hosts')} />}
            </div>
          )}
          {editor.scope_type === 'group' && (editor.selected_template_ids.length === 0 || selectedTemplates.some((item) => item.scope_type !== 'host')) && (
            <div className='col-span-2'>
              <Text strong>{t('categraf_remote.group_ids')}</Text>
              <Select
                className='w-full mt-1'
                mode='multiple'
                showSearch
                optionFilterProp='children'
                value={editor.group_ids}
                onChange={(value) => updateEditor({ group_ids: value.map((item) => Number(item)) })}
                placeholder={t('categraf_remote.group_ids_placeholder')}
              >
                {groupOptions.map((item) => (
                  <Option key={item.value} value={item.value}>
                    {item.label} ({item.value})
                  </Option>
                ))}
              </Select>
              {groupOptions.length === 0 && <Alert className='mt-2' type='warning' showIcon message={t('categraf_remote.no_registered_groups')} />}
            </div>
          )}
          <div className='col-span-2'>
            <div className='mb-2 flex items-center justify-between'>
              <Text strong>{editor.selected_template_ids.length > 0 ? t('categraf_templates.selected_content') : t('categraf_remote.content')}</Text>
              <Space size={6}>
                <Text type='secondary'>{t('categraf_remote.content_tip')}</Text>
                <Switch size='small' checked={!editor.disabled} onChange={(checked) => updateEditor({ disabled: !checked })} />
                <Text>{editor.disabled ? t('categraf_remote.disabled') : t('categraf_remote.enabled')}</Text>
              </Space>
            </div>
            {editor.selected_template_ids.length > 0 ? (
              <Space direction='vertical' className='w-full' size={12}>
                {selectedTemplates.map((template) => (
                  <Card key={template.id} size='small' title={<Space wrap><Text strong>{template.name}</Text><Tag color='blue'>{template.plugin}</Tag><Tag>{template.format.toUpperCase()}</Tag>{template.scope_type === 'host' && <Tag color='purple'>{template.target_ident}</Tag>}</Space>}>
                    <Input.TextArea
                      className='font-mono'
                      rows={Math.min(18, Math.max(6, (editor.template_contents[String(template.id)] || template.content).split('\n').length))}
                      value={editor.template_contents[String(template.id)] ?? template.content}
                      onChange={(e) => updateEditor({ template_contents: { ...editor.template_contents, [String(template.id)]: e.target.value } })}
                    />
                  </Card>
                ))}
                {selectedTemplates.some((item) => item.scope_type === 'host') && <Alert type='info' showIcon message={t('categraf_templates.host_template_scope_hint')} />}
              </Space>
            ) : (
              <Input.TextArea className='mt-1 font-mono' rows={15} value={editor.content} onChange={(e) => updateEditor({ content: e.target.value })} placeholder={t('categraf_remote.content_placeholder')} />
            )}
          </div>
        </div>
      </Modal>
    </PageLayout>
  );
}
