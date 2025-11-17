import { Link, Outlet, createRootRoute } from "@tanstack/react-router";

export const Route = createRootRoute({
  component: () => (
    <>
      <div className="min-h-screen bg-gray-50">
        {/* 导航栏 */}
        <nav className="bg-white shadow-sm border-b">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between h-16">
              <div className="flex">
                <div className="flex-shrink-0 flex items-center">
                  <h1 className="text-xl font-bold text-gray-900">
                    Sing-box 配置生成器
                  </h1>
                </div>
                <div className="hidden sm:ml-6 sm:flex sm:space-x-8 items-center">
                  <Link
                    to="/templates"
                    className="text-gray-600 hover:text-gray-900 whitespace-nowrap h-8 px-3 font-medium text-sm transition-colors flex items-center rounded-md hover:bg-gray-100"
                    activeOptions={{ exact: false }}
                    activeProps={{
                      className:
                        "text-blue-600 bg-blue-50 whitespace-nowrap  px-3 font-medium text-sm flex items-center rounded-md",
                    }}
                  >
                    配置模板
                  </Link>
                  <Link
                    to="/subscriptions"
                    className="text-gray-600 hover:text-gray-900 whitespace-nowrap h-8 px-3 font-medium text-sm transition-colors flex items-center rounded-md hover:bg-gray-100"
                    activeProps={{
                      className:
                        "text-blue-600 bg-blue-50 whitespace-nowrap px-3 font-medium text-sm flex items-center rounded-md",
                    }}
                  >
                    机场订阅
                  </Link>
                  <Link
                    to="/filters"
                    className="text-gray-600 hover:text-gray-900 whitespace-nowrap h-8 px-3 font-medium text-sm transition-colors flex items-center rounded-md hover:bg-gray-100"
                    activeProps={{
                      className:
                        "text-blue-600 bg-blue-50 whitespace-nowrap px-3 font-medium text-sm flex items-center rounded-md",
                    }}
                  >
                    过滤器
                  </Link>
                  <Link
                    to="/rules"
                    className="text-gray-600 hover:text-gray-900 whitespace-nowrap h-8 px-3 font-medium text-sm transition-colors flex items-center rounded-md hover:bg-gray-100"
                    activeProps={{
                      className:
                        "text-blue-600 bg-blue-50 whitespace-nowrap px-3 font-medium text-sm flex items-center rounded-md",
                    }}
                  >
                    规则集
                  </Link>
                  <Link
                    to="/configs"
                    className="text-gray-600 hover:text-gray-900 whitespace-nowrap h-8 px-3 font-medium text-sm transition-colors flex items-center rounded-md hover:bg-gray-100"
                    activeProps={{
                      className:
                        "text-blue-600 bg-blue-50 whitespace-nowrap px-3 font-medium text-sm flex items-center rounded-md",
                    }}
                  >
                    配置生成
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </nav>

        {/* 主要内容 */}
        <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
          <div className="px-4 py-6 sm:px-0">
            <Outlet />
          </div>
        </main>
      </div>
    </>
  ),
});
