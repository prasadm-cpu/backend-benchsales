class ResponseError extends Error {
    constructor(sm = 2, statusCode = 500, error = 'An error occurred', field = '') {
        super(error)
        this.sm = sm
        this.statusCode = statusCode
        this.error = error
        if (field !== '') this.field = field
    }
}

class ResponseHandler {
    constructor(sm = 1, data = null, error = null, field = '') {
        this.sm = sm
        if (data !== null) this.data = data
        if (error !== null) this.error = error
        if (field !== '') this.field = field
    }

    static success(sm, data, field = '') {
        return new ResponseHandler(sm, data, null, field);
    }

    static error(sm = 2, statusCode = 500, error = 'An error occured', field = '') {
        console.log(`\x1b[31m%s\x1b[0m`, error);
        throw new ResponseError(sm, statusCode, error, field);
    }
};

const AsyncWrapper = (fn) => ( req, res, next ) => {
    Promise.resolve(fn(req, res, next))
    .catch(error => {
        console.log(`\x1b[31m%s\x1b[0m`, error);
        res.status(error.statusCode || 500).json(Object.hasOwn(error, 'sm') ? error : {sm: 6, statusCode: error.statusCode || 500, error: error.message})
    });
};

export { AsyncWrapper, ResponseHandler, ResponseError };