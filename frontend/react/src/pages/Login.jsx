import { useLocation, useNavigate } from 'react-router-dom'
import { Button, Card, Form, Input, Typography, message } from 'antd'
import { UserOutlined, LockOutlined } from '@ant-design/icons'
import { setLoggedIn } from '../auth'

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from?.pathname || '/admin'

  const onFinish = (values) => {
    // 演示：任意非空账号密码即视为登录成功；接入后端时在此调用接口
    if (values.username?.trim() && values.password) {
      setLoggedIn()
      message.success('登录成功')
      navigate(from, { replace: true })
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background:
          'linear-gradient(135deg, #f0f5ff 0%, #e6f4ff 45%, #f9f0ff 100%)',
      }}
    >
      <Card
        style={{ width: 400, maxWidth: '92vw', boxShadow: '0 8px 24px rgba(0,0,0,0.08)' }}
      >
        <Typography.Title level={3} style={{ textAlign: 'center', marginBottom: 28 }}>
          后台管理登录
        </Typography.Title>
        <Form
          name="login"
          layout="vertical"
          onFinish={onFinish}
          autoComplete="off"
          requiredMark={false}
        >
          <Form.Item
            label="用户名"
            name="username"
            rules={[{ required: true, message: '请输入用户名' }]}
          >
            <Input prefix={<UserOutlined />} placeholder="用户名" size="large" />
          </Form.Item>
          <Form.Item
            label="密码"
            name="password"
            rules={[{ required: true, message: '请输入密码' }]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="密码" size="large" />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0 }}>
            <Button type="primary" htmlType="submit" size="large" block>
              登录
            </Button>
          </Form.Item>
        </Form>
      </Card>
    </div>
  )
}
