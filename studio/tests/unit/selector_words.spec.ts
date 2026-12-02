import { test } from '@japa/runner'
import { selectorWords } from '#types/selector_words'

test.group('selectorWords', () => {
  test('a plain CSS selector has nothing to add', ({ assert }) => {
    assert.isNull(selectorWords('#login-button'))
    assert.isNull(selectorWords('[data-test="error"]'))
  })

  test('a role, with its name', ({ assert }) => {
    assert.equal(selectorWords('internal:role=button[name="Login"i]'), 'button "Login"')
    assert.equal(
      selectorWords('internal:role=checkbox[checked=true][name="Remember me"s]'),
      'checkbox checked true "Remember me"'
    )
  })

  test('a test id, a placeholder, a label and a text', ({ assert }) => {
    assert.equal(selectorWords('internal:testid=[data-testid="user"s]'), 'test id "user"')
    assert.equal(
      selectorWords('internal:testid=[data-test="error"s]'),
      'test id "error" (data-test)'
    )
    assert.equal(selectorWords('internal:attr=[placeholder="Username"s]'), 'placeholder "Username"')
    assert.equal(selectorWords('internal:label="Email"i'), 'label "Email"')
    assert.equal(selectorWords('internal:text="Sign in"s'), 'text "Sign in"')
  })

  test('one selector inside another', ({ assert }) => {
    assert.equal(
      selectorWords('form#login >> internal:role=button[name="Go"i]'),
      'form#login in button "Go"'
    )
  })
})
