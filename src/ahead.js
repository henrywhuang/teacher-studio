// Keep at most one upcoming performance as compressed bytes. The renderer
// claims a pending request before it inflates or decodes any animation.
// Switching intent must never cancel a file already owned by the renderer.
export function allowAhead(connection, coarse = false, hidden = false) {
  return !(
    hidden ||
    coarse ||
    connection?.saveData ||
    connection?.type === 'cellular' ||
    ['slow-2g', '2g', '3g'].includes(connection?.effectiveType)
  )
}

export function nextPartner(deck, words) {
  const ids = deck.group?.[2]
  if (!ids || !deck.playing || deck.repeat) return
  const i = ids.indexOf(deck.id)
  if (i < 0 || i + 1 >= ids.length) return
  const key = words[ids[i + 1]]?.clip
  return key && key !== deck.word.clip ? key : undefined
}

export function compressedTake(fetchPart) {
  const jobs = new Map()
  // Completed foreground loads are already available in the decoded LRU
  // or in the HTTP cache. They are not eligible for further idle traffic.
  const seen = new Set()

  function keep(paths) {
    const eligible = new Set(paths)
    for (const [name, job] of jobs) {
      if (eligible.has(name)) continue
      jobs.delete(name)
      job.controller.abort()
    }
  }

  function prepare(paths) {
    keep(paths)
    for (const path of paths) {
      if (seen.has(path) || jobs.has(path)) continue
      const controller = new AbortController()
      const job = { controller }
      jobs.set(path, job)
      job.body = (async () => {
        try {
          const response = await fetchPart(path, { priority: 'low', signal: controller.signal })
          if (response.ok) return await response.arrayBuffer()
        } catch {
          // Optional work. Normal loading and retries stay in the foreground.
        }
        if (jobs.get(path) === job) jobs.delete(path)
        return null
      })()
    }
  }

  function claim(path) {
    const job = jobs.get(path)
    jobs.delete(path)
    seen.add(path)
    return job?.body
  }

  return { prepare, keep, claim }
}
