import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BankOutlined, LockOutlined, MobileOutlined, QrcodeOutlined, SafetyOutlined } from '@ant-design/icons'
import { Button, Checkbox, Form, Input, message } from 'antd'
import { getUserInfo, login } from '../../services/auth'
import useAuthStore from '../../store/authStore'
import styles from './index.module.css'

export default function Login() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((state) => state.setAuth)
  const [loading, setLoading] = useState(false)
  const [remember, setRemember] = useState(false)

  const handleFinish = async (values) => {
    setLoading(true)
    try {
      const data = await login({
        phone: values.phone,
        password: values.password,
      })
      setAuth(
        data.token,
        { phone: data.phone, name: data.name ?? null, role: data.role },
        remember
      )

      message.success('登录成功')
      navigate('/dashboard', { replace: true })

      try {
        const adminInfo = await getUserInfo()
        setAuth(data.token, adminInfo, remember)
      } catch (error) {
        console.warn('获取用户信息失败，将使用登录返回的基础信息', error)
      }
    } catch (error) {
      message.error(error.message || '登录失败，请稍后重试')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.logo} aria-hidden="true">
          <BankOutlined />
        </div>
        <h1 className={styles.title}>员工登录</h1>
        <p className={styles.subtitle}>欢迎回来，请使用您的员工账号登录</p>
      </header>

      <div className={styles.card}>
        <Form
          className={styles.form}
          layout="vertical"
          requiredMark={false}
          onFinish={handleFinish}
          autoComplete="off"
        >
          <Form.Item
            label="手机号"
            name="phone"
            rules={[
              { required: true, message: '请输入手机号' },
              { pattern: /^\d{11}$/, message: '请输入正确的11位手机号' },
            ]}
          >
            <Input
              prefix={<MobileOutlined />}
              placeholder="请输入手机号"
              maxLength={11}
              inputMode="numeric"
            />
          </Form.Item>

          <Form.Item
            label="密码"
            name="password"
            rules={[{ required: true, message: '请输入您的登录密码' }]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="请输入您的登录密码" />
          </Form.Item>

          <div className={styles.optionsRow}>
            <Checkbox checked={remember} onChange={(event) => setRemember(event.target.checked)}>
              记住我
            </Checkbox>
            <a className={styles.forgotLink} href="/forgot-password">
              忘记密码?
            </a>
          </div>

          <Form.Item className={styles.submitItem}>
            <Button type="primary" htmlType="submit" block loading={loading}>
              登录
            </Button>
          </Form.Item>
        </Form>

        <p className={styles.helpText}>
          无法登录？请联系{' '}
          <a className={styles.helpLink} href="mailto:admin@jinxinhua.cn">
            系统管理员
          </a>
        </p>
      </div>

      <footer className={styles.footer}>
        <a className={styles.footerLink} href="/login/qrcode">
          <QrcodeOutlined />
          扫码登录
        </a>
        <span className={styles.footerDivider} aria-hidden="true">
          |
        </span>
        <a className={styles.footerLink} href="/security">
          <SafetyOutlined />
          安全中心
        </a>
      </footer>
    </div>
  )
}
