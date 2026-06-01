import { Button } from 'antd'
import PageLayout from '../components/PageLayout'

export default function Products() {
  return (
    <PageLayout title="产品管理" actions={<Button type="primary">+ 添加产品</Button>}>
      产品管理内容待开发
    </PageLayout>
  )
}
