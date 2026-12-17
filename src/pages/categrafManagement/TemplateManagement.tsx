import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import moment from 'moment';
import {
  Alert,
  Button,
  Card,
  Input,
  message,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import { CopyOutlined, DeleteOutlined, EditOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

import { CommonStateContext } from '@/App';
import PageLayout from '@/components/pageLayout';
import { NS } from '@/pages/hosts/constants';
import { CategrafAgent, getCategrafAgents } from '@/pages/hosts/servicesAgentRegistry';
import {
  addCategrafConfigTemplate,
  CategrafConfigTemplate,
  CategrafConfigTemplateInput,
  deleteCategrafConfigTemplates,
  getCategrafConfigTemplates,
  updateCategrafConfigTemplate,
} from '@/services/categrafConfigTemplate';

const { Text } = Typography;
const { Option } = Select;

type TemplateEditor = {
  id?: number;
  name: string;
  plugin: string;
  category: string;
  description: string;
  format: 'toml' | 'yaml' | 'json';
  content: string;
  scope_type: 'shared' | 'host';
  target_ident: string;
};

const EMPTY_EDITOR: TemplateEditor = {
  name: '',
  plugin: '',
  category: '自定义',
  description: '',
  format: 'toml',
  content: '',
  scope_type: 'shared',
  target_ident: '',
};

function timeText(value?: number) {
  return value ? moment.unix(value).format('YYYY-MM-DD HH:mm:ss') : '-';
}

export default function CategrafTemplateManagement() {
  const { t } = useTranslation(NS);
  const { profile } = useContext(CommonStateContext);
  const isAdmin = !!profile?.admin || !!profile?.roles?.includes('Admin');
  const [rows, setRows] = useState<CategrafConfigTemplate[]>([]);
  const [agents, setAgents] = useState<CategrafAgent[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>();
  const [visible, setVisible] = useState(false);
  const [preview, setPreview] = useState<CategrafConfigTemplate>();
  const [editor, setEditor] = useState<TemplateEditor>(EMPTY_EDITOR);

  const eligibleAgents = useMemo(
    () => agents.filter((agent) => ['active', 'suspect', 'offline'].includes(agent.status)),
    [agents],
  );
  const hostOptions = useMemo(
    () => eligibleAgents.map((agent) => ({
      value: agent.ident,
      label: agent.hostname && agent.hostname !== agent.ident ? `${agent.ident} (${agent.hostname})${agent.host_ip ? ` · ${agent.host_ip}` : ''}` : `${agent.ident}${agent.host_ip ? ` · ${agent.host_ip}` : ''}`,
    })),
    [eligibleAgents],
  );
  const categories = useMemo(() => Array.from(new Set(rows.map((row) => row.category).filter(Boolean))).sort(), [rows]);
  const filteredRows = useMemo(
    () => rows.filter((row) => !category || row.category === category),
    [rows, category],
  );

  const reload = useCallback(async (query = '') => {
    setLoading(true);
    try {
      const [templates, agentRows] = await Promise.all([getCategrafConfigTemplates(query ? { query } : undefined), getCategrafAgents()]);
      setRows(Array.isArray(templates) ? templates : []);
      setAgents(Array.isArray(agentRows) ? agentRows : []);
    } catch (error: any) {
      message.error(error?.message || t('categraf_templates.load_failed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (isAdmin) reload('');
  }, [isAdmin, reload]);

  const openCreate = () => {
    setEditor({ ...EMPTY_EDITOR });
    setVisible(true);
  };

  const openEdit = (row: CategrafConfigTemplate) => {
    setEditor({
      id: row.id,
      name: row.name,
      plugin: row.plugin,
      category: row.category,
      description: row.description,
      format: row.format,
      content: row.content,
      scope_type: row.scope_type,
      target_ident: row.target_ident || '',
    });
    setVisible(true);
  };

  const copyTemplate = (row: CategrafConfigTemplate) => {
    setEditor({
      name: `${row.name}（自定义）`,
      plugin: row.plugin,
      category: row.category,
      description: row.description,
      format: row.format,
      content: row.content,
      scope_type: 'shared',
      target_ident: '',
    });
    setVisible(true);
  };

  const save = async () => {
    const payload: CategrafConfigTemplateInput = {
      name: editor.name.trim(),
      plugin: editor.plugin.trim().toLowerCase(),
      category: editor.category.trim() || '自定义',
      description: editor.description.trim(),
      format: editor.format,
      content: editor.content,
      scope_type: editor.scope_type,
      target_ident: editor.scope_type === 'host' ? editor.target_ident : '',
    };
    if (!payload.name || !payload.plugin || !payload.content.trim()) {
      message.warning(t('categraf_templates.required'));
      return;
    }
    if (!/^[a-z][a-z0-9_]{0,63}$/.test(payload.plugin)) {
      message.warning(t('categraf_templates.invalid_plugin'));
      return;
    }
    if (payload.scope_type === 'host' && !payload.target_ident) {
      message.warning(t('categraf_templates.select_host'));
      return;
    }
    setSaving(true);
    try {
      if (editor.id) {
        await updateCategrafConfigTemplate({ ...payload, id: editor.id });
        message.success(t('categraf_templates.updated'));
      } else {
        await addCategrafConfigTemplate(payload);
        message.success(t('categraf_templates.created'));
      }
      setVisible(false);
      await reload(search);
    } catch (error: any) {
      message.error(error?.message || t('categraf_templates.save_failed'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (row: CategrafConfigTemplate) => {
    try {
      await deleteCategrafConfigTemplates([row.id]);
      message.success(t('categraf_templates.deleted'));
      reload(search);
    } catch (error: any) {
      message.error(error?.message || t('categraf_templates.delete_failed'));
    }
  };

  const columns = [
    { title: t('categraf_templates.name'), dataIndex: 'name', key: 'name', width: 200, ellipsis: true },
    { title: t('categraf_templates.plugin'), dataIndex: 'plugin', key: 'plugin', width: 120, render: (value: string) => <Tag color='blue'>{value}</Tag> },
    { title: t('categraf_templates.category'), dataIndex: 'category', key: 'category', width: 110 },
    {
      title: t('categraf_templates.scope'), key: 'scope', width: 190,
      render: (_: any, row: CategrafConfigTemplate) => row.scope_type === 'host'
        ? <Tooltip title={row.target_ident}><Tag color='purple'>{t('categraf_templates.host_only')}</Tag><Text ellipsis>{row.target_ident}</Text></Tooltip>
        : <Tag color='green'>{t('categraf_templates.shared')}</Tag>,
    },
    { title: t('categraf_templates.source'), dataIndex: 'built_in', key: 'source', width: 100, render: (value: boolean) => value ? <Tag>{t('categraf_templates.builtin')}</Tag> : <Tag color='cyan'>{t('categraf_templates.custom')}</Tag> },
    { title: t('categraf_templates.updated_at'), dataIndex: 'update_at', key: 'updated_at', width: 160, render: timeText },
    {
      title: t('common:table.operations'), key: 'actions', fixed: 'right' as const, width: 150,
      render: (_: any, row: CategrafConfigTemplate) => (
        <Space size={4}>
          <Tooltip title={t('categraf_templates.preview')}>
            <Button size='small' type='text' onClick={() => setPreview(row)}>{t('categraf_templates.preview')}</Button>
          </Tooltip>
          {row.built_in ? (
            <Tooltip title={t('categraf_templates.copy_custom')}>
              <Button size='small' type='text' icon={<CopyOutlined />} onClick={() => copyTemplate(row)} />
            </Tooltip>
          ) : (
            <>
              <Tooltip title={t('common:btn.edit')}><Button size='small' type='text' icon={<EditOutlined />} onClick={() => openEdit(row)} /></Tooltip>
              <Popconfirm title={t('categraf_templates.delete_confirm')} onConfirm={() => remove(row)}>
                <Tooltip title={t('common:btn.delete')}><Button size='small' type='text' danger icon={<DeleteOutlined />} /></Tooltip>
              </Popconfirm>
            </>
          )}
        </Space>
      ),
    },
  ];

  if (!isAdmin) return null;

  return (
    <PageLayout title={t('categraf_templates.title')}>
      <div className='n9e h-full overflow-auto p-4'>
        <Card bordered={false}>
          <Space direction='vertical' size={14} className='w-full'>
            <Alert type='info' showIcon message={t('categraf_templates.help_title')} description={t('categraf_templates.help_description')} />
            <div className='flex flex-wrap items-center justify-between gap-3'>
              <Space wrap>
                <Input.Search allowClear value={search} placeholder={t('categraf_templates.search')} style={{ width: 320 }} onChange={(e) => setSearch(e.target.value)} onSearch={(value) => reload(value)} />
                <Select allowClear value={category} placeholder={t('categraf_templates.filter_category')} style={{ width: 160 }} onChange={setCategory}>
                  {categories.map((item) => <Option key={item} value={item}>{item}</Option>)}
                </Select>
              </Space>
              <Space wrap>
                <Text type='secondary'>{t('categraf_templates.summary', { total: rows.length, builtin: rows.filter((row) => row.built_in).length, custom: rows.filter((row) => !row.built_in).length })}</Text>
                <Button icon={<ReloadOutlined />} onClick={() => reload(search)} loading={loading}>{t('common:btn.reload')}</Button>
                <Button type='primary' icon={<PlusOutlined />} onClick={openCreate}>{t('categraf_templates.add')}</Button>
              </Space>
            </div>
            <Table<CategrafConfigTemplate>
              rowKey='id'
              size='small'
              loading={loading}
              columns={columns as any}
              dataSource={filteredRows}
              pagination={{ pageSize: 15, showSizeChanger: true, showTotal: (total) => t('common:table.total', { total }) }}
              scroll={{ x: 1050 }}
            />
          </Space>
        </Card>
      </div>

      <Modal
        title={editor.id ? t('categraf_templates.edit_title') : t('categraf_templates.add_title')}
        visible={visible}
        width={920}
        onCancel={() => setVisible(false)}
        onOk={save}
        confirmLoading={saving}
        okText={t('common:btn.save')}
        cancelText={t('common:btn.cancel')}
        destroyOnClose
      >
        <div className='grid grid-cols-2 gap-3'>
          <div><Text strong>{t('categraf_templates.name')}</Text><Input className='mt-1' maxLength={191} value={editor.name} onChange={(e) => setEditor((s) => ({ ...s, name: e.target.value }))} /></div>
          <div><Text strong>{t('categraf_templates.plugin')}</Text><Input className='mt-1' maxLength={64} value={editor.plugin} placeholder='mysql / redis / nginx' onChange={(e) => setEditor((s) => ({ ...s, plugin: e.target.value }))} /></div>
          <div><Text strong>{t('categraf_templates.category')}</Text><Select className='mt-1 w-full' value={editor.category} onChange={(value) => setEditor((s) => ({ ...s, category: value }))}>
            {['操作系统', '网络', '数据库', 'Web 服务', '中间件', '容器', '自定义'].map((item) => <Option key={item} value={item}>{item}</Option>)}
          </Select></div>
          <div><Text strong>{t('categraf_templates.format')}</Text><Select className='mt-1 w-full' value={editor.format} onChange={(value) => setEditor((s) => ({ ...s, format: value }))}><Option value='toml'>TOML</Option><Option value='yaml'>YAML</Option><Option value='json'>JSON</Option></Select></div>
          <div className='col-span-2'><Text strong>{t('categraf_templates.description')}</Text><Input className='mt-1' maxLength={512} value={editor.description} onChange={(e) => setEditor((s) => ({ ...s, description: e.target.value }))} /></div>
          <div><Text strong>{t('categraf_templates.scope')}</Text><Select className='mt-1 w-full' value={editor.scope_type} onChange={(value) => setEditor((s) => ({ ...s, scope_type: value, target_ident: value === 'host' ? s.target_ident : '' }))}><Option value='shared'>{t('categraf_templates.shared')}</Option><Option value='host'>{t('categraf_templates.host_only')}</Option></Select></div>
          {editor.scope_type === 'host' && <div><Text strong>{t('categraf_templates.target_host')}</Text><Select className='mt-1 w-full' showSearch optionFilterProp='label' value={editor.target_ident || undefined} options={hostOptions} onChange={(value) => setEditor((s) => ({ ...s, target_ident: value }))} placeholder={t('categraf_templates.select_host')} />{eligibleAgents.length === 0 && <Alert className='mt-2' type='warning' showIcon message={t('categraf_templates.no_eligible_hosts')} />}</div>}
          <div className='col-span-2'><div className='mb-1 flex justify-between'><Text strong>{t('categraf_templates.content')}</Text><Text type='secondary'>{t('categraf_templates.content_hint')}</Text></div><Input.TextArea className='font-mono' rows={16} value={editor.content} onChange={(e) => setEditor((s) => ({ ...s, content: e.target.value }))} placeholder={t('categraf_templates.content_placeholder')} /></div>
        </div>
      </Modal>

      <Modal title={preview?.name} visible={!!preview} width={900} footer={<Button onClick={() => setPreview(undefined)}>{t('common:btn.close')}</Button>} onCancel={() => setPreview(undefined)}>
        {preview && <Space direction='vertical' className='w-full' size={8}>
          <Space wrap><Tag color='blue'>{preview.plugin}</Tag><Tag>{preview.category}</Tag><Tag>{preview.built_in ? t('categraf_templates.builtin') : t('categraf_templates.custom')}</Tag>{preview.scope_type === 'host' && <Tag color='purple'>{preview.target_ident}</Tag>}</Space>
          <Text type='secondary'>{preview.description}</Text>
          <Input.TextArea readOnly value={preview.content} rows={20} className='font-mono' />
        </Space>}
      </Modal>
    </PageLayout>
  );
}
