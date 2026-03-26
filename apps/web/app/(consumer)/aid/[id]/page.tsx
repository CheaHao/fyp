'use client';

import { use } from 'react';
import Link from 'next/link';
import { ArrowLeft, Heart, Package, Store, Calendar, CheckCircle2, XCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  useAidProgram,
  useAidProductEligibility,
  useAidSupermarketEligibility,
} from '@/hooks/use-aid';
import { SaraRecommendations } from '@/components/consumer/sara-recommendations';

export default function AidProgramDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: programData, isLoading } = useAidProgram(id);
  const { data: productsData, isLoading: loadingProducts } = useAidProductEligibility(id);
  const { data: supermarketsData, isLoading: loadingSupermarkets } =
    useAidSupermarketEligibility(id);

  const program = (programData as any)?.data ?? programData;
  const products = (productsData as any)?.data ?? productsData ?? [];
  const supermarkets = (supermarketsData as any)?.data ?? supermarketsData ?? [];

  const eligibleProducts = Array.isArray(products)
    ? products.filter((p: any) => p.eligible !== false)
    : [];
  const eligibleSupermarkets = Array.isArray(supermarkets)
    ? supermarkets.filter((s: any) => s.eligible !== false)
    : [];

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-24 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
    );
  }

  if (!program) {
    return (
      <div className="text-center py-16">
        <Heart className="mx-auto size-10 text-muted-foreground/50" />
        <p className="mt-3 text-sm text-muted-foreground">Program not found.</p>
        <Link href="/aid" className={buttonVariants({ variant: 'outline', size: 'sm' }) + ' mt-4'}>
          Back to Programs
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 mt-0.5"
          render={<Link href="/aid" />}
        >
          <ArrowLeft className="size-4" />
        </Button>
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">{program.name}</h1>
          {program.description && (
            <p className="text-muted-foreground text-sm mt-1">{program.description}</p>
          )}
          <p className="text-xs text-muted-foreground mt-1">
            <Calendar className="inline size-3 mr-1" />
            Since {new Date(program.createdAt).toLocaleDateString('en-MY')}
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        <Card className="rounded-2xl shadow-sm">
          <CardContent className="pt-5 pb-4 flex items-center gap-3">
            <div className="flex items-center justify-center size-11 rounded-xl bg-primary/10 shrink-0">
              <Package className="size-5 text-primary" />
            </div>
            <div>
              <div className="text-xl font-bold">{eligibleProducts.length}</div>
              <p className="text-xs text-muted-foreground">Eligible Products</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl shadow-sm">
          <CardContent className="pt-5 pb-4 flex items-center gap-3">
            <div className="flex items-center justify-center size-11 rounded-xl bg-primary/10 shrink-0">
              <Store className="size-5 text-primary" />
            </div>
            <div>
              <div className="text-xl font-bold">{eligibleSupermarkets.length}</div>
              <p className="text-xs text-muted-foreground">Participating Stores</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="sara">
        <TabsList>
          <TabsTrigger value="sara">SARA Recommendations</TabsTrigger>
          <TabsTrigger value="products">Eligible Products</TabsTrigger>
          <TabsTrigger value="supermarkets">Supermarkets</TabsTrigger>
        </TabsList>

        <TabsContent value="sara" className="mt-4">
          <SaraRecommendations programId={id} />
        </TabsContent>

        <TabsContent value="products" className="mt-4">
          {loadingProducts ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 rounded-lg" />
              ))}
            </div>
          ) : eligibleProducts.length === 0 ? (
            <div className="text-center py-12">
              <Package className="mx-auto size-8 text-muted-foreground/50" />
              <p className="mt-2 text-sm text-muted-foreground">
                No eligible products listed for this program.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {eligibleProducts.map((product: any) => (
                <Link key={product.aidProductEligibilityId} href={`/products/${product.productId}`}>
                  <Card className="hover:border-primary/40 transition-colors cursor-pointer">
                    <CardContent className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {product.productName ?? product.productId}
                        </p>
                        {product.source && (
                          <p className="text-xs text-muted-foreground">Source: {product.source}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {product.eligible !== false ? (
                          <CheckCircle2 className="size-4 text-green-600" />
                        ) : (
                          <XCircle className="size-4 text-red-500" />
                        )}
                        {product.effectiveTo && (
                          <Badge variant="outline" className="text-[10px]">
                            Until {new Date(product.effectiveTo).toLocaleDateString('en-MY')}
                          </Badge>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="supermarkets" className="mt-4">
          {loadingSupermarkets ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-12 rounded-lg" />
              ))}
            </div>
          ) : eligibleSupermarkets.length === 0 ? (
            <div className="text-center py-12">
              <Store className="mx-auto size-8 text-muted-foreground/50" />
              <p className="mt-2 text-sm text-muted-foreground">
                No participating supermarkets listed for this program.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {eligibleSupermarkets.map((sm: any) => (
                <Card key={sm.aidSupermarketEligibilityId}>
                  <CardContent className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">
                        {sm.supermarketName ?? sm.supermarketId}
                      </p>
                      {sm.source && (
                        <p className="text-xs text-muted-foreground">Source: {sm.source}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <CheckCircle2 className="size-4 text-green-600" />
                      {sm.effectiveTo && (
                        <Badge variant="outline" className="text-[10px]">
                          Until {new Date(sm.effectiveTo).toLocaleDateString('en-MY')}
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
