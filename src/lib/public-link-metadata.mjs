import { get } from 'node:https'
import { lookup } from 'node:dns'
import { Readable } from 'node:stream'
import ipaddr from 'ipaddr.js'
import { lookupMetadata } from './link-metadata.mjs'

// Check the actual address used by the socket, including on each redirect.
function fetchPublicPage(url, { signal, headers }) {
  return new Promise((resolve, reject) => {
    get(
      url,
      {
        agent: false,
        signal,
        headers,
        family: 4,
        lookup(hostname, options, callback) {
          lookup(hostname, { family: 4 }, (error, address, family) => {
            if (error) return callback(error)
            if (ipaddr.parse(address).range() !== 'unicast')
              return callback(new Error('Non-public address'))
            callback(null, address, family)
          })
        },
      },
      (res) => {
        const headers = new Headers()
        for (const key of ['content-type', 'location'])
          if (res.headers[key]) headers.set(key, res.headers[key])
        if (res.statusCode !== 200) {
          res.destroy()
          resolve({ ok: false, status: res.statusCode, headers })
          return
        }
        resolve({ ok: true, status: 200, headers, body: Readable.toWeb(res) })
      },
    ).on('error', reject)
  })
}

export function publicLinkMetadata(href) {
  return lookupMetadata(href, fetchPublicPage)
}
