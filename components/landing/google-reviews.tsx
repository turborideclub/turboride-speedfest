import Script from "next/script"

/** The client's Jotform "Turboride Google Reviews" widget. Its script fills the empty div. */
const WIDGET_ID = "01a2a1c8f740700081ced7cab643c68adc98"

export function GoogleReviews() {
  return (
    <div className="w-full min-w-0">
      <div id={`JFWebsiteWidget-${WIDGET_ID}`} />
      <Script src={`https://www.jotform.com/website-widgets/embed/${WIDGET_ID}`} strategy="lazyOnload" />
    </div>
  )
}
