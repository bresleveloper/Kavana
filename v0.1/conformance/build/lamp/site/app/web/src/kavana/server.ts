// The way from the browser side to a function of the server. A function of the source is run by its name, with its
// values by their names. A function of a library carries the name of its library: 'TeamOne.tellTheBaker'.
//
// This file and api.ts, which asks an api entry and uses the REST API of a table, are the only places that know how
// the two sides talk. A webpart goes through them.

// The one request. It gives back the answer of the server as it is.
export async function askFunction(name: string, values: Record<string, unknown> = {}): Promise<Response> {
  return fetch('/api/functions/' + name.split('.').map(encodeURIComponent).join('/'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
  })
}

export async function runFunction(name: string, values: Record<string, unknown> = {}): Promise<unknown> {
  const answer = await askFunction(name, values)
  if (!answer.ok) throw new Error('The function ' + name + ' did not run: the server answered ' + answer.status + '.')
  return answer.status === 204 ? undefined : answer.json()
}
