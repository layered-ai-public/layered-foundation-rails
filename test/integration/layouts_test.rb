require "test_helper"

class LayoutsTest < ActionDispatch::IntegrationTest
  test "public pages use the public layout, without layered-ui's logo or menu" do
    get root_path

    assert_response :success
    assert_select "html.public"
    assert_select "nav#l-ui-navigation", count: 0
    assert_select "img[src*='layered_ui/logo_']", count: 0
  end
end
