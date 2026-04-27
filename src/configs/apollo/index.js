const apolloConfig = {
    peoples: { 
        endpoint: '/mixed_people/api_search',
        method: 'POST',
        query: doc => ({
            per_page: doc.limit ?? 15,
            page: doc.pg ?? 1,
            'person_titles[]': doc.titles,
            'organization_locations[]': doc.companyLocations,
            'q_organization_domains_list[]': doc.companyDomain
        }),
        response: ({ error, people }) =>{
            if (error) throw new Error(error);
            return people.map(person => ({
                peopleId: person?.id,
                firstName: person?.first_name,
                lastName: person?.last_name ?? person?.last_name_obfuscated,
                designation: person?.title,
                hasEmail: person?.has_email,
                hasPhone: person?.has_direct_phone === 'Yes' ? 'Yes' : 'Maybe'
            }))
        } 
    },
    profiles: {
        // endpoint: '/people/match',
        endpoint: '/people/bulk_match',
        method: 'POST',
        query: (doc, webhookUrl) => ({
            'reveal_personal_emails': doc?.getEmail ?? true,
            'reveal_phone_number': doc?.getPhone ?? false,
            'webhook_url': doc?.getPhone && (webhookUrl ?? '') // T.B.D
        }),
        body: doc => ({
            details: doc.details.map(detail => ({
                id: detail.peopleId,
                first_name: detail.firstName,
                last_name: detail.lastName,
                domain: detail.domain,
                linkedin_url: detail.linkedInUrl
            }))
        }),
        response: ({ error, matches }) => {
            if (error) throw new Error(error);
            return matches.map(match => ({
                peopleId: match?.id,
                emailStatus: match?.email_status,
                location: match?.formatted_address ?? ([match?.city, match?.state, match?.country].filter(Boolean).join(', ') || undefined),
                designation: match?.title,
                email: match?.email,
                firstName: match?.first_name,
                lastName: match?.last_name
            }));
        }
    }
};

export { apolloConfig };