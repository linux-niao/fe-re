import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import moment from 'moment';
import {
  Alert,
  Button,
  Drawer,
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
  KeyOutlined,
  PlusOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

import { CommonStateContext } from '@/App';
import {
  addCategrafRemoteConfig,
  CategrafRemoteConfig,
  CategrafRemoteConfigInput,
  deleteCategrafRemoteConfig,
  getCategrafRemoteConfigs,
  updateCategrafRemoteConfig,
} from '@/services/categrafRemoteConfig';

import { NS } from '../../../constants';

const { Text } = Typography;
const { Option } = Select;

interface Props {
  selectedIdents?: string[];
  gids?: string;
}

interface EditorState {
  id?: number;
  name: string;
  plugin: string;
  format: 'toml' | 'yaml' | 'json';
  content: string;
  scope_type: 'all' | 'host' | 'group';
  target_idents: string[];
  target_ident_text: string;
  group_ids: number[];
  disabled: boolean;
}

const EMPTY_EDITOR: EditorState = {
  name: '',
  plugin: '',
  format: 'toml',
  content: '',
  scope_type: 'host',
  target_idents: [],
  target_ident_text: '',
  group_ids: [],
  disabled: false,
};

function parseIdents(value: string): string[] {
  return Array.from(new Set(value.split(/[\r\n,;\s]+/).map((item) => item.trim()).filter(Boolean)));
}

export default function CategrafRemoteConfigsDrawer({ selectedIdents = [], gids }: Props) {
  const { t } = useTranslation(NS);
  const { busiGroups = [] } = useContext(CommonStateContext);
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<CategrafRemoteConfig[]>([]);
  const [editorVisible, setEditorVisible] = useState(false);
  const [editor, setEditor] = useState<EditorState>(EMPTY_EDITOR);
  const [updatingId, setUpdatingId] = useState<number>();

  const groupOptions = useMemo(
    () => busiGroups.map((item) => ({ value: item.id, label: item.name })),
    [busiGroups],
  );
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

  useEffect(() => {
    if (visible) loadConfigs('');
  }, [visible, loadConfigs]);

  const openCreate = () => {
    const currentGroupIds = (gids || '')
      .split(',')
      .map((item) => Number(item.trim()))
      .filter((item) => Number.isInteger(item) && item > 0);
    const useHostScope = selectedIdents.length > 0;
    setEditor({
      ...EMPTY_EDITOR,
      // Prefer the explicit host selection; otherwise preselect the current business-group filter.
      scope_type: useHostScope ? 'host' : currentGroupIds.length > 0 ? 'group' : 'host',
      target_idents: useHostScope ? selectedIdents : [],
      target_ident_text: useHostScope ? selectedIdents.join('\n') : '',
      group_ids: useHostScope ? [] : currentGroupIds,
    });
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
      target_ident_text: (record.target_idents || []).join('\n'),
      group_ids: record.group_ids || [],
      disabled: !!record.disabled,
    });
    setEditorVisible(true);
  };

  const updateEditor = (patch: Partial<EditorState>) => {
    setEditor((current) => ({ ...current, ...patch }));
  };

  const saveConfig = async () => {
    const name = editor.name.trim();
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
    if (editor.scope_type === 'host' && parseIdents(editor.target_ident_text).length === 0) {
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
      target_idents: editor.scope_type === 'host' ? parseIdents(editor.target_ident_text) : [],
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

  return (
    <>
      <Button type='primary' ghost icon={<KeyOutlined />} onClick={() => setVisible(true)}>
        {t('categraf_remote.entry')}
      </Button>
      <Drawer
        title={t('categraf_remote.title')}
        width={1050}
        visible={visible}
        onClose={() => setVisible(false)}
        destroyOnClose={false}
        bodyStyle={{ padding: 16 }}
      >
        <Space direction='vertical' size={12} className='w-full'>
          <Alert
            type='info'
            showIcon
            message={t('categraf_remote.channel_title')}
            description={t('categraf_remote.channel_description')}
          />
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <Space wrap>
              <Input.Search
                allowClear
                placeholder={t('categraf_remote.search_placeholder')}
                style={{ width: 260 }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onSearch={(value) => loadConfigs(value)}
              />
              <Button icon={<ReloadOutlined />} onClick={() => loadConfigs('')} loading={loading}>
                {t('common:btn.reload')}
              </Button>
            </Space>
            <Space wrap>
<Button type='primary' icon={<PlusOutlined />} onClick={openCreate}>
                {t('categraf_remote.add')}
              </Button>
            </Space>
          </div>
          {selectedIdents.length > 0 && (
            <Text type='secondary'>
              {t('categraf_remote.selected_hosts', { count: selectedIdents.length })}
              {selectedIdents.length <= 5 ? `：${selectedIdents.join(', ')}` : ''}
            </Text>
          )}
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
      </Drawer>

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
          <div>
            <Text strong>{t('categraf_remote.scope')}</Text>
            <Select className='w-full mt-1' value={editor.scope_type} onChange={(value) => updateEditor({ scope_type: value })}>
              <Option value='all'>{t('categraf_remote.scope_all')}</Option>
              <Option value='host'>{t('categraf_remote.scope_host')}</Option>
              <Option value='group'>{t('categraf_remote.scope_group')}</Option>
            </Select>
          </div>
          {editor.scope_type === 'all' && (
            <div className='col-span-2'>
              <Alert type='warning' showIcon message={t('categraf_remote.scope_all_warning')} />
            </div>
          )}
          {editor.scope_type === 'host' && (
            <div className='col-span-2'>
              <Text strong>{t('categraf_remote.target_idents')}</Text>
              <Input.TextArea
                className='mt-1'
                rows={3}
                value={editor.target_ident_text}
                placeholder={t('categraf_remote.target_idents_placeholder')}
                onChange={(e) => updateEditor({ target_ident_text: e.target.value, target_idents: parseIdents(e.target.value) })}
              />
            </div>
          )}
          {editor.scope_type === 'group' && (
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
            </div>
          )}
          <div className='col-span-2'>
            <div className='flex items-center justify-between'>
              <Text strong>{t('categraf_remote.content')}</Text>
              <Space size={6}>
                <Text type='secondary'>{t('categraf_remote.content_tip')}</Text>
                <Switch
                  size='small'
                  checked={!editor.disabled}
                  onChange={(checked) => updateEditor({ disabled: !checked })}
                />
                <Text>{editor.disabled ? t('categraf_remote.disabled') : t('categraf_remote.enabled')}</Text>
              </Space>
            </div>
            <Input.TextArea
              className='mt-1 font-mono'
              rows={15}
              value={editor.content}
              onChange={(e) => updateEditor({ content: e.target.value })}
              placeholder={t('categraf_remote.content_placeholder')}
            />
          </div>
        </div>
      </Modal>


    </>
  );
}
