import SwaggerViewer from '@/components/SwaggerViewer';

export const metadata = {
  title: 'API Documentation | ft_transcendence',
  description: 'Interactive OpenAPI / Swagger documentation for ft_transcendence REST API',
};

export default function ApiDocsPage() {
  return (
    <div>
      <SwaggerViewer />
    </div>
  );
}
