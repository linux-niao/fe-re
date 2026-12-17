import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  CheckCircleOutlined,
  CopyOutlined,
  PlusOutlined,
  ReloadOutlined,
  StopOutlined,
} from '@ant-design/icons';
import moment from 'moment';
import { useTranslation } from 'react-i18next';

import { CommonStateContext } from '@/App';
import PageLayout from '@/components/pageLayout';
import { copy2ClipBoard } from '@/utils';
import {
  approveCategrafAgent,
  createCategrafEnrollmentTicket,
  getCategrafAgents,
  getCategrafEnrollmentTickets,
  revokeCategrafEnrollmentTicket,
  retireCategrafAgent,
  CategrafAgent,
  EnrollmentTicket,
} from '@/pages/hosts/servicesAgentRegistry';
import { NS } from '@/pages/hosts/constants';

const { Text } = Typography;

const statusColor: Record<string, string> = {
  pending: 'orange',
  active: 'green',
  suspect: 'gold',
  offline: 'default',
  retired: 'red',
  revoked: 'red',
  quarantined: 'red',
};

const credentialColor: Record<string, string> = { active: 'green', missing: 'red', revoked: 'red', expired: 'orange' };

function displayTime(value?: number) {
  return value ? moment.unix(value).format('YYYY-MM-DD HH:mm:ss') : '-';
}

export default function AgentManagement() {
  const { t } = useTranslation(NS);
  const common = useContext(CommonStateContext);
  const profile = common.profile;
  const isAdmin = !!profile?.admin || !!profile?.roles?.includes('Admin');
  const busiGroups = common.busiGroups || [];
  const [activeTab, setActiveTab] = useState('agents');
  const [agents, setAgents] = useState<CategrafAgent[]>([]);
  const [agentQuery, setAgentQuery] = useState('');
  const [tickets, setTickets] = useState<EnrollmentTicket[]>([]);
  const [loading, setLoading] = useState(false);
  const [createVisible, setCreateVisible] = useState(false);
  const [tokenVisible, setTokenVisible] = useState(false);
  const [issuedToken, setIssuedToken] = useState('');
  const [issuedTicket, setIssuedTicket] = useState<EnrollmentTicket | null>(null);
  const [creating, setCreating] = useState(false);
  const [form] = Form.useForm();

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [agentRows, ticketRows] = await Promise.all([getCategrafAgents(agentQuery ? { query: agentQuery } : undefined), getCategrafEnrollmentTickets()]);
      setAgents(agentRows);
      setTickets(ticketRows);
    } catch (error: any) {
      message.error(error?.message || t('agent_registry.load_failed'));
    } finally {
      setLoading(false);
    }
  }, [agentQuery, t]);

  useEffect(() => {
    if (isAdmin) reload();
  }, [isAdmin, reload]);

  const agentColumns = useMemo(
    () => [
      { title: t('agent_registry.ident'), dataIndex: 'ident', key: 'ident', width: 170, ellipsis: true },
      { title: t('agent_registry.agent_id'), dataIndex: 'agent_id', key: 'agent_id', width: 230, ellipsis: true },
      { title: t('agent_registry.host_ip'), dataIndex: 'host_ip', key: 'host_ip', width: 130 },
      { title: t('agent_registry.version'), dataIndex: 'agent_version', key: 'agent_version', width: 110 },
      {
        title: t('agent_registry.credential'), dataIndex: 'credential_status', key: 'credential_status', width: 120,
        render: (status: string) => <Tag color={credentialColor[status] || 'default'}>{t(`agent_registry.credential_${status}`, status || 'unknown')}</Tag>,
      },
      {
        title: t('agent_registry.status'),
        dataIndex: 'status',
        key: 'status',
        width: 110,
        render: (status: string) => <Tag color={statusColor[status] || 'default'}>{t(`agent_registry.status_${status}`, status)}</Tag>,
      },
      { title: t('agent_registry.last_heartbeat'), dataIndex: 'last_heartbeat_at', key: 'last_heartbeat_at', width: 160, render: displayTime },
      { title: t('agent_registry.last_grpc'), dataIndex: 'last_grpc_at', key: 'last_grpc_at', width: 160, render: displayTime },
      { title: t('agent_registry.last_remote_write'), dataIndex: 'last_remote_write_at', key: 'last_remote_write_at', width: 160, render: displayTime },
      {
        title: t('agent_registry.actions'),
        key: 'actions',
        fixed: 'right' as const,
        width: 165,
        render: (_: any, row: CategrafAgent) => (
          <Space size='small'>
            {row.status === 'pending' && (
              <>
                <Popconfirm
                  title={t('agent_registry.approve_confirm')}
                  onConfirm={async () => {
                    await approveCategrafAgent(row.agent_id);
                    message.success(t('agent_registry.approved'));
                    reload();
                  }}
                >
                  <Button size='small' type='link' icon={<CheckCircleOutlined />}>
                    {t('agent_registry.approve')}
                  </Button>
                </Popconfirm>
                <Popconfirm
                  title={t('agent_registry.reject_confirm')}
                  onConfirm={async () => {
                    await retireCategrafAgent(row.agent_id);
                    message.success(t('agent_registry.rejected'));
                    reload();
                  }}
                >
                  <Button size='small' type='link' danger icon={<StopOutlined />}>
                    {t('agent_registry.reject')}
                  </Button>
                </Popconfirm>
              </>
            )}
            {['active', 'suspect', 'offline'].includes(row.status) && (
              <Popconfirm
                title={t('agent_registry.retire_confirm')}
                onConfirm={async () => {
                  await retireCategrafAgent(row.agent_id);
                  message.success(t('agent_registry.retired'));
                  reload();
                }}
              >
                <Button size='small' type='link' danger icon={<StopOutlined />}>
                  {t('agent_registry.retire')}
                </Button>
              </Popconfirm>
            )}
          </Space>
        ),
      },
    ],
    [reload, t],
  );

  const ticketColumns = useMemo(
    () => [
      { title: t('agent_registry.ticket_name'), dataIndex: 'name', key: 'name' },
      { title: t('agent_registry.usage'), key: 'usage', render: (_: any, row: EnrollmentTicket) => `${row.used_count}/${row.max_uses}` },
      { title: t('agent_registry.auto_approve'), dataIndex: 'auto_approve', key: 'auto_approve', render: (value: boolean) => (value ? t('agent_registry.yes') : t('agent_registry.no')) },
      { title: t('agent_registry.expires'), dataIndex: 'expires_at', key: 'expires_at', render: displayTime },
      { title: t('agent_registry.created_by'), dataIndex: 'create_by', key: 'create_by' },
      {
        title: t('agent_registry.actions'),
        key: 'actions',
        render: (_: any, row: EnrollmentTicket) =>
          row.revoked_at ? (
            <Tag color='red'>{t('agent_registry.revoked')}</Tag>
          ) : (
            <Popconfirm
              title={t('agent_registry.revoke_ticket_confirm')}
              onConfirm={async () => {
                await revokeCategrafEnrollmentTicket(row.id);
                message.success(t('agent_registry.ticket_revoked'));
                reload();
              }}
            >
              <Button size='small' type='link' danger>
                {t('agent_registry.revoke')}
              </Button>
            </Popconfirm>
          ),
      },
    ],
    [reload, t],
  );

  const submitTicket = async () => {
    const values = await form.validateFields();
    setCreating(true);
    try {
      const result = await createCategrafEnrollmentTicket({
        name: values.name,
        max_uses: values.max_uses,
        ttl_seconds: values.ttl_hours * 3600,
        auto_approve: values.auto_approve,
        group_ids: values.group_ids || [],
      });
      setIssuedTicket(result.ticket);
      setIssuedToken(result.token);
      setCreateVisible(false);
      setTokenVisible(true);
      form.resetFields();
      reload();
    } catch (error: any) {
      message.error(error?.message || t('agent_registry.load_failed'));
    } finally {
      setCreating(false);
    }
  };

  if (!isAdmin) return null;

  return (
    <PageLayout title={t('agent_registry.title')}>
      <div className='n9e h-full overflow-auto p-4'>
        <Card bordered={false}>
          <Tabs activeKey={activeTab} onChange={setActiveTab}>
            <Tabs.TabPane tab={t('agent_registry.agents')} key='agents'>
              <div className='mb-3 flex flex-wrap items-center justify-between gap-3 border-b pb-3'>
                <div className='min-w-0'>
                  <Typography.Text strong>{t('agent_registry.agents')}</Typography.Text>
                  <div className='mt-1'>
                    <Typography.Text type='secondary'>{t('agent_registry.agent_list_help')}</Typography.Text>
                  </div>
                </div>
                <Space wrap>
                  <Input.Search
                    allowClear
                    placeholder={t('agent_registry.agent_search_fingerprint')}
                    style={{ width: 340 }}
                    onSearch={(value) => setAgentQuery(value.trim())}
                  />
                  <Button icon={<ReloadOutlined />} onClick={reload} loading={loading}>
                    {t('common:btn.reload')}
                  </Button>
                </Space>
              </div>
              <Table
                rowKey='agent_id'
                size='small'
                loading={loading}
                columns={agentColumns as any}
                dataSource={agents}
                scroll={{ x: 1400 }}
                pagination={{ pageSize: 20, showSizeChanger: true }}
                expandable={{
                  expandedRowRender: (row: CategrafAgent) => (
                    <Descriptions size='small' bordered column={2}>
                      <Descriptions.Item label={t('agent_registry.fingerprint')} span={2}>
                        {row.machine_fingerprint ? <Text copyable>{row.machine_fingerprint}</Text> : <Tag color='orange'>{t('agent_registry.credential_legacy')}</Tag>}
                      </Descriptions.Item>
                      <Descriptions.Item label={t('agent_registry.identity_source')}>{row.identity_source || '-'}</Descriptions.Item>
                      <Descriptions.Item label={t('agent_registry.credential_version')}>{row.credential_version || '-'}</Descriptions.Item>
                      <Descriptions.Item label={t('agent_registry.credential_scopes')}>{row.credential_scopes || '-'}</Descriptions.Item>
                      <Descriptions.Item label={t('agent_registry.credential_created')}>{displayTime(row.credential_created_at)}</Descriptions.Item>
                      <Descriptions.Item label={t('agent_registry.credential_expires')}>{row.credential_expires_at ? displayTime(row.credential_expires_at) : t('agent_registry.credential_no_expiry')}</Descriptions.Item>
                      <Descriptions.Item label={t('agent_registry.credential_revoked_at')}>{displayTime(row.credential_revoked_at)}</Descriptions.Item>
                      <Descriptions.Item label={t('agent_registry.credential_last_used')}>{displayTime(row.credential_last_used_at)}</Descriptions.Item>
                      <Descriptions.Item label={t('agent_registry.credential')} span={2}>
                        {t('agent_registry.credential_check_note')}
                      </Descriptions.Item>
                    </Descriptions>
                  ),
                }}
              />
            </Tabs.TabPane>
            <Tabs.TabPane tab={t('agent_registry.enrollment_tickets')} key='tickets'>
              <div className='mb-3 flex flex-wrap items-center justify-between gap-3 border-b pb-3'>
                <div className='min-w-0'>
                  <Typography.Text strong>{t('agent_registry.enrollment_tickets')}</Typography.Text>
                  <div className='mt-1'>
                    <Typography.Text type='secondary'>{t('agent_registry.ticket_list_help')}</Typography.Text>
                  </div>
                </div>
                <Space wrap>
                  <Button icon={<ReloadOutlined />} onClick={reload} loading={loading}>
                    {t('common:btn.reload')}
                  </Button>
                  <Button type='primary' icon={<PlusOutlined />} onClick={() => setCreateVisible(true)}>
                    {t('agent_registry.create_ticket')}
                  </Button>
                </Space>
              </div>
              <Table rowKey='id' size='small' loading={loading} columns={ticketColumns as any} dataSource={tickets} pagination={{ pageSize: 20, showSizeChanger: true }} />
            </Tabs.TabPane>
          </Tabs>
        </Card>
      </div>

      <Modal title={t('agent_registry.create_ticket')} visible={createVisible} onCancel={() => setCreateVisible(false)} onOk={submitTicket} confirmLoading={creating} okText={t('common:btn.create')}>
        <Form form={form} layout='vertical' initialValues={{ name: '', max_uses: 1, ttl_hours: 24, auto_approve: false, group_ids: [] }}>
          <Form.Item name='name' label={t('agent_registry.ticket_name')} rules={[{ required: true }]}>
            <Input maxLength={191} />
          </Form.Item>
          <Space align='start' style={{ display: 'flex' }}>
            <Form.Item name='max_uses' label={t('agent_registry.max_uses')} rules={[{ required: true }]}>
              <InputNumber min={1} max={100000} />
            </Form.Item>
            <Form.Item name='ttl_hours' label={t('agent_registry.ttl_hours')} rules={[{ required: true }]}>
              <InputNumber min={1} max={2160} />
            </Form.Item>
          </Space>
          <Form.Item name='group_ids' label={t('agent_registry.bind_groups')}>
            <Select mode='multiple' allowClear options={busiGroups.map((group) => ({ label: group.name, value: group.id }))} />
          </Form.Item>
          <Form.Item name='auto_approve' label={t('agent_registry.auto_approve')} valuePropName='checked'>
            <Switch />
          </Form.Item>
          <Typography.Text type='secondary'>{t('agent_registry.ticket_help')}</Typography.Text>
        </Form>
      </Modal>

      <Modal
        title={t('agent_registry.token_title')}
        visible={tokenVisible}
        onCancel={() => {
          setTokenVisible(false);
          setIssuedToken('');
          setIssuedTicket(null);
        }}
        footer={
          <Button
            type='primary'
            onClick={() => {
              copy2ClipBoard(issuedToken);
              message.success(t('agent_registry.token_copied'));
            }}
          >
            {t('agent_registry.copy_token')} <CopyOutlined />
          </Button>
        }
      >
        <p>{t('agent_registry.token_once')}</p>
        <Typography.Paragraph copyable={{ text: issuedToken }} style={{ wordBreak: 'break-all', padding: 12, background: 'var(--fc-fill-2)' }}>
          {issuedToken}
        </Typography.Paragraph>
        {issuedTicket && <Typography.Text type='secondary'>{t('agent_registry.ticket_name')}: {issuedTicket.name} / ID: {issuedTicket.id}</Typography.Text>}
      </Modal>
    </PageLayout>
  );
}
