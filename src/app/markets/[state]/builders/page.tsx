import { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { BuilderCard } from '@/components/builders/BuilderCard'
import { US_STATES, APP_NAME } from '@/lib/constants'
import { createClient } from '@/lib/supabase/server'
import { RichContent } from '@/components/ui/RichContent'
import {
  Building2,
  BarChart3,
  MapPin,
  Search,
} from 'lucide-react'
import { JsonLd } from '@/components/seo/JsonLd'

interface MarketBuildersPageProps {
  params: Promise<{ state: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

export async function generateMetadata({ params }: MarketBuildersPageProps): Promise<Metadata> {
  const { state } = await params
  const stateInfo = US_STATES.find(s => s.slug === state.toLowerCase())

  if (!stateInfo) return {}

  const supabase = await createClient()
  const { data: statePageData } = await supabase
    .from('state_pages')
    .select('meta_title,meta_description,intro')
    .eq('state_code', stateInfo.code)
    .maybeSingle()

  const statePage = statePageData as {
    meta_title: string | null
    meta_description: string | null
    intro: string | null
  } | null

  return {
    title: statePage?.meta_title || `Find New Home Builders in ${stateInfo.name} | ${APP_NAME}`,
    description: statePage?.meta_description || statePage?.intro || `Browse verified new home builders across ${stateInfo.name}. Discover state and city builder profiles in ${stateInfo.name}.`,
    keywords: [
      `new home builders ${stateInfo.name}`,
      `home builders directory ${stateInfo.name}`,
      `${stateInfo.name} new construction builders`,
    ],
  }
}

function safeArray(arr: any): any[] {
  if (!arr) return []
  return Array.isArray(arr) ? arr : [arr]
}

type StatePageContent = {
  state_code: string
  intro: string | null
  key_stats: string | null
  market_overview: string | null
  builder_landscape: string | null
  featured_cities: string | null
  faqs: string | null
  meta_title: string | null
  meta_description: string | null
}

function parseKeyStats(value: string | null | undefined) {
  if (!value) return []

  const tokens = value
    .split('|')
    .map((token) => token.trim())
    .filter(Boolean)
    .filter((token) => !/^:?-{3,}:?$/.test(token))

  if (tokens[0]?.toLowerCase() === 'metric' && tokens[1]?.toLowerCase() === 'value') {
    tokens.splice(0, 2)
  }

  const stats: { metric: string; value: string }[] = []
  for (let index = 0; index < tokens.length; index += 2) {
    const metric = tokens[index]
    const statValue = tokens[index + 1]
    if (metric && statValue) stats.push({ metric, value: statValue })
  }

  return stats
}

export default async function MarketBuildersPage(props: MarketBuildersPageProps) {
  const params = await props.params
  const searchParams = await props.searchParams

  const stateSlug = params.state.toLowerCase()
  const stateInfo = US_STATES.find(s => s.slug === stateSlug)

  if (!stateInfo) {
    notFound()
  }

  const selectedSizes = typeof searchParams.size === 'string' ? searchParams.size.split(',') : []
  const query = typeof searchParams.q === 'string' ? searchParams.q.trim().toLowerCase() : ''
  const page = typeof searchParams.page === 'string' ? parseInt(searchParams.page) : 1

  const supabase = await createClient()
  const { data: statePageData } = await supabase
    .from('state_pages')
    .select('state_code,intro,key_stats,market_overview,builder_landscape,featured_cities,faqs,meta_title,meta_description')
    .eq('state_code', stateInfo.code)
    .maybeSingle()

  const statePage = statePageData as StatePageContent | null
  const stateStats = parseKeyStats(statePage?.key_stats)

  const { data: builders } = await supabase
    .from('builders')
    .select('*, communities(*), builder_markets(*)')
    .order('name')

  const builderData: any[] = builders || []

  let displayBuilders = builderData.map(b => {
    const rawCommunities = safeArray(b.communities)
    const rawBuilderMarkets = safeArray(b.builder_markets)

    const statesFromCommunities = rawCommunities.map((c: any) => (c.state_code || c.state || '').toUpperCase())
    const statesFromBuilderMarkets = rawBuilderMarkets.map((m: any) => (m.state_code || '').toUpperCase())

    const activeMarkets = Array.from(new Set([...statesFromCommunities, ...statesFromBuilderMarkets])).filter(Boolean).sort()

    let minPrice = Infinity
    let maxPrice = 0
    rawCommunities.forEach((c: any) => {
      if (c.min_price && c.min_price < minPrice) minPrice = c.min_price
      if (c.max_price && c.max_price > maxPrice) maxPrice = c.max_price
    })

    const validPrices = minPrice !== Infinity
    const priceRangeLabel = validPrices
      ? `$${(minPrice / 1000).toFixed(0)}k - $${(maxPrice / 1000).toFixed(0)}k`
      : 'Pricing TBD'

    const communitiesCount = rawCommunities.length
    const homesBuilt = rawCommunities.reduce((sum: number, c: any) => sum + (c.total_homes || c.home_count || 0), 0)
    const specialties = Array.from(new Set(rawCommunities.flatMap((c: any) => c.home_types || []))).slice(0, 3)

    return {
      ...b,
      reviewCount: b.review_count,
      isVerified: b.is_verified,
      isPremium: b.is_premium,
      yearFounded: b.year_founded,
      homesBuilt,
      communitiesCount,
      activeMarkets,
      specialties,
      priceRange: {
        min: validPrices ? minPrice : 0,
        max: validPrices ? maxPrice : 0,
        label: priceRangeLabel,
      },
      featuredCommunities: [],
      logo: b.logo_url || '/placeholder-builder.svg',
    }
  })

  displayBuilders = displayBuilders.filter(b => b.activeMarkets.includes(stateInfo.code.toUpperCase()))

  if (query) {
    displayBuilders = displayBuilders.filter((builder) => {
      const haystack = [
        builder.name,
        builder.description,
        builder.headquarters,
        ...safeArray(builder.builder_markets).map((market: any) => market.city),
      ].filter(Boolean).join(' ').toLowerCase()
      return haystack.includes(query)
    })
  }

  if (selectedSizes.length > 0) {
    displayBuilders = displayBuilders.filter((builder) => {
      const stateCount = builder.activeMarkets.length
      const size = stateCount >= 20 ? 'national' : stateCount >= 5 ? 'regional' : 'local'
      return selectedSizes.includes(size)
    })
  }

  const ITEMS_PER_PAGE = 12
  const totalResults = displayBuilders.length
  const totalPages = Math.max(1, Math.ceil(totalResults / ITEMS_PER_PAGE))
  const paginatedBuilders = displayBuilders.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE)

  const buildQueryString = (updates: Record<string, string | null>) => {
    const newParams = new URLSearchParams()
    Object.entries(searchParams).forEach(([k, v]) => {
      if (typeof v === 'string') newParams.set(k, v)
      else if (Array.isArray(v)) newParams.set(k, v[0])
    })
    Object.entries(updates).forEach(([k, v]) => {
      if (v === null) newParams.delete(k)
      else newParams.set(k, v)
    })
    return newParams.toString()
  }

  const { data: { user } } = await supabase.auth.getUser()
  const isAdmin = !!user

  const contentSections = [
    { title: 'State Market Overview', content: statePage?.market_overview },
    { title: 'Builder Landscape', content: statePage?.builder_landscape },
    { title: 'Featured Cities', content: statePage?.featured_cities },
    { title: 'FAQs', content: statePage?.faqs },
  ].filter((s): s is { title: string; content: string } => Boolean(s.content))

  return (
    <>
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: `New Home Builders in ${stateInfo.name}`,
        description: `Browse top-rated new home builders in ${stateInfo.name}.`,
        url: `https://newhomessection.com/builders/${stateInfo.slug}`,
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: displayBuilders.map((builder, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            item: {
              '@type': 'Organization',
              name: builder.name,
              description: builder.description,
              url: `https://newhomessection.com/builders/${builder.slug}`,
            }
          }))
        }
      }} />

      <div className="min-h-screen bg-slate-50">
        {/* Breadcrumb */}
        <div className="bg-slate-900 border-b border-white/10">
          <div className="container mx-auto px-4 py-3">
            <nav className="text-sm text-slate-400">
              <Link href="/" className="hover:text-white transition-colors">Home</Link>
              <span className="mx-2">/</span>
              <Link href="/builders" className="hover:text-white transition-colors">Builders</Link>
              <span className="mx-2">/</span>
              <span className="text-white">{stateInfo.name}</span>
            </nav>
          </div>
        </div>

        {/* Hero — heading centered, intro paragraph left-aligned */}
        <section className="bg-slate-900 text-white py-12 md:py-16">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto">
              <div className="text-center">
                <span className="inline-flex items-center gap-1 text-sm font-medium text-emerald-400 uppercase tracking-wider">
                  <MapPin className="h-4 w-4" />
                  {stateInfo.name} Market
                </span>
                <h1 className="text-3xl md:text-5xl font-bold mt-3 mb-4">
                  Top Builders in
                  <span className="block text-emerald-400">{stateInfo.name}</span>
                </h1>
              </div>
              <p className="text-lg text-slate-300 mb-8 max-w-2xl">
                {statePage?.intro || `Browse verified builders serving ${stateInfo.name}. Community and home inventory is coming soon.`}
              </p>
              {(stateStats.length > 0 || displayBuilders.length > 0) && (
                <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg border border-white/15 bg-white/10 p-4 backdrop-blur-sm text-center">
                    <Building2 className="mx-auto mb-2 h-5 w-5 text-emerald-400" />
                    <p className="text-2xl font-bold">{displayBuilders.length}</p>
                    <p className="text-sm text-slate-300">Builders</p>
                  </div>
                  {stateStats.slice(0, 3).map((stat) => (
                    <div key={stat.metric} className="rounded-lg border border-white/15 bg-white/10 p-4 backdrop-blur-sm text-center">
                      <BarChart3 className="mx-auto mb-2 h-5 w-5 text-emerald-400" />
                      <p className="text-2xl font-bold">{stat.value}</p>
                      <p className="text-sm text-slate-300">{stat.metric}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Search — full-width, directly after hero */}
        <section className="py-6">
          <div className="container mx-auto px-4">
            <Card className="shadow-lg border-0">
              <CardContent className="p-4">
                <form className="flex flex-col md:flex-row gap-4" action={`/builders/${stateInfo.slug}`}>
                  <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search builders by name..."
                      name="q"
                      defaultValue={typeof searchParams.q === 'string' ? searchParams.q : ''}
                      className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                    />
                  </div>
                  <Button className="h-12 px-8 bg-emerald-600 hover:bg-emerald-700 w-full md:w-auto">
                    Search
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Builder List — full-width, no sidebar */}
        <section className="pb-12">
          <div className="container mx-auto px-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">
                  {stateInfo.name} Builders
                </h2>
                <p className="text-sm text-slate-500">
                  Showing {totalResults} builder{totalResults !== 1 ? 's' : ''}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {paginatedBuilders.length > 0 ? (
                paginatedBuilders.map((builder) => (
                  <BuilderCard
                    key={builder.id}
                    builder={builder}
                    isAdmin={isAdmin}
                  />
                ))
              ) : (
                <div className="p-8 text-center bg-white rounded-lg border border-slate-200">
                  <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <h3 className="text-lg font-medium text-slate-900">No builders found</h3>
                  <p className="text-slate-500 mt-1">
                    Try adjusting your search or check back later for new builders in {stateInfo.name}.
                  </p>
                </div>
              )}
            </div>

            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} asChild={page > 1}>
                  {page > 1 ? (
                    <Link scroll={false} href={`/builders/${stateInfo.slug}?${buildQueryString({ page: String(page - 1) })}`}>Previous</Link>
                  ) : (
                    <span>Previous</span>
                  )}
                </Button>
                <span className="text-sm text-slate-500 px-4">
                  Page {page} of {totalPages}
                </span>
                <Button variant="outline" size="sm" disabled={page >= totalPages} asChild={page < totalPages}>
                  {page < totalPages ? (
                    <Link scroll={false} href={`/builders/${stateInfo.slug}?${buildQueryString({ page: String(page + 1) })}`}>Next</Link>
                  ) : (
                    <span>Next</span>
                  )}
                </Button>
              </div>
            )}
          </div>
        </section>

        {/* Content boxes — after builders, full-width stacked, HTML rendering */}
        {contentSections.length > 0 && (
          <section className="border-t border-slate-200 bg-white py-10">
            <div className="container mx-auto px-4">
              <div className="flex flex-col gap-6">
                {contentSections.map(({ title, content }) => (
                  <article key={title} className="rounded-lg border border-slate-200 bg-slate-50 p-6">
                    <h2 className="text-lg font-semibold text-slate-950 mb-3">{title}</h2>
                    <RichContent
                      content={content}
                      className="text-sm leading-6 text-slate-700"
                    />
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </>
  )
}
