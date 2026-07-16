import { useEffect, useState } from 'react'
import { Alert, Descriptions, Spin } from 'antd'
import PageLayout from '../components/PageLayout'
import { getUserInfo } from '../services/auth'
import useAuthStore from '../store/authStore'

export default function Settings() {
  const cached = useAuthStore((s) => s.adminInfo)
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState(cached)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const data = await getUserInfo()
        if (!cancelled) setProfile(data)
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || '加载账号信息失败')
          if (cached) setProfile(cached)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [cached])

  return (
    <PageLayout title="设置">
      <Spin spinning={loading}>
        {error ? (
          <Alert type="warning" showIcon message={error} style={{ marginBottom: 16 }} />
        ) : null}
        <Descriptions bordered column={1} title="当前管理员">
          <Descriptions.Item label="姓名">{profile?.name || '—'}</Descriptions.Item>
          <Descriptions.Item label="手机号">{profile?.phone || '—'}</Descriptions.Item>
          <Descriptions.Item label="角色">{profile?.role || '—'}</Descriptions.Item>
        </Descriptions>
        <Alert
          style={{ marginTop: 16 }}
          type="info"
          showIcon
          message="系统配置项（支付、物流密钥等）请在服务端环境变量中维护，后台暂不提供在线改密/改配置。"
        />
      </Spin>
    </PageLayout>
  )
}
