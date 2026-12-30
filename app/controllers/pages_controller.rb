class PagesController < ApplicationController
  layout "public"

  def index
    # @page_title falls back to the application name (set by layered-ui-rails).
    # Set @page_description for the <meta name="description"> tag.
  end
end
