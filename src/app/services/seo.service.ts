
import { DOCUMENT } from '@angular/common';
import { Inject, Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import {
  ActivatedRouteSnapshot,
  NavigationEnd,
  Router
} from '@angular/router';
import { filter } from 'rxjs/operators';

interface PageSeo {
  title: string;
  description: string;
  robots?: string;
  image?: string;
  type?: string;
}

@Injectable({
  providedIn: 'root'
})
export class SeoService {

  private readonly domain = 'https://credicore.co.ke';

  private readonly defaultImage =
    `${this.domain}/assets/creditbank.png`;

  constructor(
    private readonly router: Router,
    private readonly titleService: Title,
    private readonly metaService: Meta,
    @Inject(DOCUMENT) private readonly document: Document
  ) {
    this.router.events
      .pipe(
        filter(
          (event): event is NavigationEnd =>
            event instanceof NavigationEnd
        )
      )
      .subscribe(() => {
        this.updatePageMetadata();
      });
  }

  private updatePageMetadata(): void {

    const route = this.getDeepestRoute(
      this.router.routerState.snapshot.root
    );

    const seo = route.data['seo'] as PageSeo | undefined;

    // Pages without explicit public SEO metadata should not be indexed.
    const title = seo?.title ?? 'Private Account | CrediCore';

    const description = seo?.description ??
      'Secure CrediCore account access.';

    const robots = seo?.robots ?? 'noindex, nofollow';

    const image = seo?.image ?? this.defaultImage;

    const type = seo?.type ?? 'website';

    const canonicalUrl = this.getCanonicalUrl();

    // Browser title
    this.titleService.setTitle(title);

    // Standard SEO metadata
    this.metaService.updateTag({
      name: 'description',
      content: description
    });

    this.metaService.updateTag({
      name: 'robots',
      content: robots
    });

    // Open Graph metadata
    this.metaService.updateTag({
      property: 'og:title',
      content: title
    });

    this.metaService.updateTag({
      property: 'og:description',
      content: description
    });

    this.metaService.updateTag({
      property: 'og:type',
      content: type
    });

    this.metaService.updateTag({
      property: 'og:url',
      content: canonicalUrl
    });

    this.metaService.updateTag({
      property: 'og:image',
      content: image
    });

    this.metaService.updateTag({
      property: 'og:site_name',
      content: 'CrediCore PropertyHub'
    });

    // Twitter metadata
    this.metaService.updateTag({
      name: 'twitter:card',
      content: 'summary_large_image'
    });

    this.metaService.updateTag({
      name: 'twitter:title',
      content: title
    });

    this.metaService.updateTag({
      name: 'twitter:description',
      content: description
    });

    this.metaService.updateTag({
      name: 'twitter:image',
      content: image
    });

    // Canonical URL
    this.updateCanonicalLink(canonicalUrl);
  }

  private getDeepestRoute(
    route: ActivatedRouteSnapshot
  ): ActivatedRouteSnapshot {

    let currentRoute = route;

    while (currentRoute.firstChild) {
      currentRoute = currentRoute.firstChild;
    }

    return currentRoute;
  }

  private getCanonicalUrl(): string {

    const cleanUrl = this.router.url
      .split('?')[0]
      .split('#')[0];

    const normalizedPath =
      cleanUrl === '/'
        ? '/'
        : `/${cleanUrl.replace(/^\/+|\/+$/g, '')}`;

    return `${this.domain}${normalizedPath}`;
  }

  private updateCanonicalLink(url: string): void {

    let canonical = this.document.querySelector(
      'link[rel="canonical"]'
    ) as HTMLLinkElement | null;

    if (!canonical) {
      canonical = this.document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      this.document.head.appendChild(canonical);
    }

    canonical.setAttribute('href', url);
  }
}
