import { Alert } from 'antd'
import PageLayout from '../components/PageLayout'

export default function Customers() {
  return (
    <PageLayout title="顾客管理">
      <Alert
        type="info"
        showIcon
        message="顾客列表接口尚未提供"
        description="当前 users 表仅存 openid，后台无顾客 CRUD / 列表 API。待后端提供管理端用户接口后再接入本页。"
      />
    </PageLayout>
  )
}
