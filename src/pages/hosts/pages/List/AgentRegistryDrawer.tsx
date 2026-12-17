import React, { useEffect, useMemo, useState } from 'react';
import { Button, Drawer, Table, Tabs, Tag, Space, Tooltip, Modal, Form, Input, InputNumber, Switch, Select, Popconfirm, message, Typography } from 'antd';
import { SafetyCertificateOutlined, ReloadOutlined, PlusOutlined, CopyOutlined, CheckCircleOutlined, StopOutlined } from '@ant-design/icons';
import moment from 'moment';
import { useTranslation } from 'react-i18next';
import { copy2ClipBoard } from '@/utils';
import { CommonStateContext } from '@/App';
import {
  approveCategrafAgent,
  createCategrafEnrollmentTicket,
  getCategrafAgents,
  getCategrafEnrollmentTickets,
  revokeCategrafEnrollmentTicket,
  retireCategrafAgent,
  CategrafAgent,
  EnrollmentTicket,
} from '../../servicesAgentRegistry';
import { NS } from '../../constants';

const statusColor: Record<string, string> = {
  pending: 'orange',
  active: 'green',
  suspect: 'gold',
  offline: 'default',
  retired: 'red',
  revoked: 'red',
  quarantined: 'red',
};

function displayTime(value?: number) {
  return value ? moment.unix(value).format('YYYY-MM-DD HH:mm:ss') : '-';
}

export default function AgentRegistryDrawer() {
  const { t } = useTranslation(NS);
  const { profile } = React.useContext(CommonStateContext);
  const isAdmin = !!profile?.admin || !!profile?.roles?.includes('Admin');
  const [visible, setVisible] = useState(false);
  const [activeTab, setActiveTab] = useState('agents');
  const [agents, setAgents] = useState<CategrafAgent[]>([]);
  const [tickets, setTickets] = useState<EnrollmentTicket[]>([]);
  const [loading, setLoading] = useState(false);
  const [createVisible, setCreateVisible] = useState(false);
  const [tokenVisible, setTokenVisible] = useState(false);
  const [issuedToken, setIssuedToken] = useState('');
  const [issuedTicket, setIssuedTicket] = useState<EnrollmentTicket | null>(null);
  const [form] = Form.useForm();
  const common = React.useContext(CommonStateContext);
  const busiGroups = common.busiGroups || [];

  const reload = async () => {
    setLoading(true);
    try {
      const [agentRows, ticketRows] = await Promise.all([getCategrafAgents(), getCategrafEnrollmentTickets()]);
      setAgents(agentRows);
      setTickets(ticketRows);
    } catch (e: any) {
      message.error(e?.message || t('agent_registry.load_failed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) reload();
  }, [visible]);

  const agentColumns = useMemo(
    () => [
      { title: t('agent_registry.ident'), dataIndex: 'ident', key: 'ident', width: 160, ellipsis: true },
      { title: t('agent_registry.agent_id'), dataIndex: 'agent_id', key: 'agent_id', width: 230, ellipsis: true },
      { title: t('agent_registry.host_ip'), dataIndex: 'host_ip', key: 'host_ip', width: 130 },
      { title: t('agent_registry.version'), dataIndex: 'agent_version', key: 'agent_version', width: 100 },
      {
        title: t('agent_registry.status'),
        dataIndex: 'status',
        key: 'status',
        width: 105,
        render: (status: string) => <Tag color={statusColor[status] || 'default'}>{t(`agent_registry.status_${status}`, status)}</Tag>,
      },
      {
        title: t('agent_registry.last_heartbeat'),
        dataIndex: 'last_heartbeat_at',
        key: 'last_heartbeat_at',
        width: 155,
        render: displayTime,
      },
      {
        title: t('agent_registry.last_grpc'),
        dataIndex: 'last_grpc_at',
        key: 'last_grpc_at',
        width: 155,
        render: displayTime,
      },
      {
        title: t('agent_registry.last_remote_write'),
        dataIndex: 'last_remote_write_at',
        key: 'last_remote_write_at',
        width: 155,
        render: displayTime,
      },
      {
        title: t('agent_registry.actions'),
        key: 'actions',
        fixed: 'right' as const,
        width: 155,
        render: (_: any, row: CategrafAgent) => (
          <Space size='small'>
            {row.status === 'pending' && (
              <>
                <Popconfirm title={t('agent_registry.approve_confirm')} onConfirm={async () => { await approveCategrafAgent(row.agent_id); message.success(t('agent_registry.approved')); reload(); }}>
                  <Button size='small' type='link' icon={<CheckCircleOutlined />}>{t('agent_registry.approve')}</Button>
                </Popconfirm>
                <Popconfirm title={t('agent_registry.reject_confirm')} onConfirm={async () => { await retireCategrafAgent(row.agent_id); message.success(t('agent_registry.rejected')); reload(); }}>
                  <Button size='small' type='link' danger icon={<StopOutlined />}>{t('agent_registry.reject')}</Button>
                </Popconfirm>
              </>
            )}
            {row.status === 'active' || row.status === 'suspect' || row.status === 'offline' ? (
              <Popconfirm title={t('agent_registry.retire_confirm')} onConfirm={async () => { await retireCategrafAgent(row.agent_id); message.success(t('agent_registry.retired')); reload(); }}>
                <Button size='small' type='link' danger icon={<StopOutlined />}>{t('agent_registry.retire')}</Button>
              </Popconfirm>
            ) : null}
          </Space>
        ),
      },
    ],
    [t],
  );

  const ticketColumns = [
    { title: t('agent_registry.ticket_name'), dataIndex: 'name', key: 'name' },
    { title: t('agent_registry.usage'), key: 'usage', render: (_: any, row: EnrollmentTicket) => `${row.used_count}/${row.max_uses}` },
    { title: t('agent_registry.auto_approve'), dataIndex: 'auto_approve', key: 'auto_approve', render: (v: boolean) => (v ? t('agent_registry.yes') : t('agent_registry.no')) },
    { title: t('agent_registry.expires'), dataIndex: 'expires_at', key: 'expires_at', render: displayTime },
    { title: t('agent_registry.created_by'), dataIndex: 'create_by', key: 'create_by' },
    {
      title: t('agent_registry.actions'),
      key: 'actions',
      render: (_: any, row: EnrollmentTicket) => row.revoked_at ? <Tag color='red'>{t('agent_registry.revoked')}</Tag> : (
        <Popconfirm title={t('agent_registry.revoke_ticket_confirm')} onConfirm={async () => { await revokeCategrafEnrollmentTicket(row.id); message.success(t('agent_registry.ticket_revoked')); reload(); }}>
          <Button size='small' type='link' danger>{t('agent_registry.revoke')}</Button>
        </Popconfirm>
      ),
    },
  ];

  const submitTicket = async () => {
    const values = await form.validateFields();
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
  };

  if (!isAdmin) return null;

  return (
    <>
      <Tooltip title={t('agent_registry.entry_tip')}>
        <Button icon={<SafetyCertificateOutlined />} onClick={() => setVisible(true)}>{t('agent_registry.entry')}</Button>
      </Tooltip>
      <Drawer
        title={t('agent_registry.title')}
        width={1120}
        visible={visible}
        onClose={() => setVisible(false)}
        destroyOnClose={false}
        extra={<Space><Button icon={<ReloadOutlined />} onClick={reload}>{t('common:btn.refresh')}</Button><Button type='primary' icon={<PlusOutlined />} onClick={() => setCreateVisible(true)}>{t('agent_registry.create_ticket')}</Button></Space>}
      >
        <Tabs activeKey={activeTab} onChange={setActiveTab}>
          <Tabs.TabPane tab={t('agent_registry.agents')} key='agents'>
            <Table rowKey='agent_id' size='small' loading={loading} columns={agentColumns as any} dataSource={agents} scroll={{ x: 1250 }} pagination={{ pageSize: 20, showSizeChanger: true }} />
          </Tabs.TabPane>
          <Tabs.TabPane tab={t('agent_registry.enrollment_tickets')} key='tickets'>
            <Table rowKey='id' size='small' loading={loading} columns={ticketColumns as any} dataSource={tickets} pagination={{ pageSize: 20 }} />
          </Tabs.TabPane>
        </Tabs>
      </Drawer>

      <Modal title={t('agent_registry.create_ticket')} visible={createVisible} onCancel={() => setCreateVisible(false)} onOk={submitTicket} okText={t('common:btn.create')}>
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
            <Select mode='multiple' allowClear options={busiGroups.map((g) => ({ label: g.name, value: g.id }))} />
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
        onCancel={() => { setTokenVisible(false); setIssuedToken(''); }}
        footer={<Button type='primary' onClick={() => { copy2ClipBoard(issuedToken); message.success(t('agent_registry.token_copied')); }}>{t('agent_registry.copy_token')} <CopyOutlined /></Button>}
      >
        <p>{t('agent_registry.token_once')}</p>
        <Typography.Paragraph copyable={{ text: issuedToken }} style={{ wordBreak: 'break-all', padding: 12, background: 'var(--fc-fill-2)' }}>
          {issuedToken}
        </Typography.Paragraph>
        {issuedTicket && <Typography.Text type='secondary'>{t('agent_registry.ticket_name')}: {issuedTicket.name} / ID: {issuedTicket.id}</Typography.Text>}
      </Modal>
    </>
  );
}
